// Messagerie directe.
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");
const { emitToUser } = require("../socket");
const { pushDirectMessage } = require("../utils/notify");
const { canStartConversation, isMinor, MAX_PENDING_REQUEST_MESSAGES } = require("../services/policy");
const { isBlockedBetween } = require("../services/blocks");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const REASON_MESSAGES = {
  blocked: "Impossible d'envoyer un message à cette personne",
  closed: "Cette personne ne reçoit pas de messages privés",
  minor: "Pour protéger les mineurs, vous devez vous suivre mutuellement pour échanger en privé",
  following_only: "Cette personne n'accepte que les messages des personnes qu'elle suit",
};

const otherOf = (conv, me) => conv.participants.find((p) => (p._id || p).toString() !== me);

function formatConversation(conv, me) {
  const o = conv.toObject ? conv.toObject() : conv;
  const other = otherOf(o, me);
  return {
    _id: o._id,
    status: o.status,
    origin: o.origin,
    isRequest: o.status === "request" && o.requestedBy?.toString() !== me,
    pendingMine: o.status === "request" && o.requestedBy?.toString() === me,
    other: other && other.username ? { _id: other._id, username: other.username, avatar: other.avatar } : null,
    lastMessage: o.lastMessage?.at ? { text: o.lastMessage.text, sender: o.lastMessage.sender, at: o.lastMessage.at } : null,
    unread: (o.unread instanceof Map ? o.unread.get(me) : o.unread?.[me]) || 0,
    updatedAt: o.updatedAt,
  };
}

async function loadConversation(id, me) {
  if (!isValidId(id)) throw new HttpError(404, "Conversation introuvable");
  const conv = await Conversation.findOne({ _id: id, participants: me }).populate("participants", "username avatar");
  if (!conv) throw new HttpError(404, "Conversation introuvable");
  return conv;
}

// ---------------- Boîte de réception ----------------
exports.listConversations = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const box = req.query.box === "requests" ? "requests" : "primary";
  const filter =
    box === "requests"
      ? { participants: me, status: "request", requestedBy: { $ne: me } }
      : { participants: me, $or: [{ status: "active" }, { status: "request", requestedBy: me }] };
  filter.hiddenFor = { $ne: me };

  const convs = await Conversation.find(filter).sort({ updatedAt: -1 }).limit(100).populate("participants", "username avatar");
  res.json(convs.map((c) => formatConversation(c, me)));
});

exports.unreadSummary = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const convs = await Conversation.find({ participants: me, hiddenFor: { $ne: me } }).select("status requestedBy unread").lean();
  let unread = 0;
  let requests = 0;
  convs.forEach((c) => {
    if (c.status === "request" && c.requestedBy?.toString() !== me) requests += 1;
    else unread += c.unread?.[me] || 0;
  });
  res.json({ unread, requests });
});

// ---------------- Démarrer (ou retrouver) une conversation ----------------
exports.startConversation = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const { userId } = req.body;
  if (!isValidId(userId) || userId === me) throw new HttpError(400, "Destinataire invalide");

  const existing = await Conversation.findOne({ participants: { $all: [me, userId], $size: 2 } }).populate("participants", "username avatar");
  if (existing) {
    if (existing.hiddenFor.some((h) => h.toString() === me)) {
      existing.hiddenFor = existing.hiddenFor.filter((h) => h.toString() !== me);
      await existing.save();
    }
    return res.json(formatConversation(existing, me));
  }

  const [sender, recipient] = await Promise.all([
    User.findById(me).select("following birthDate").lean(),
    User.findById(userId).select("following birthDate dmPolicy").lean(),
  ]);
  if (!recipient) throw new HttpError(404, "Utilisateur introuvable");

  const decision = canStartConversation({
    blocked: await isBlockedBetween(me, userId),
    iFollowThem: (sender.following || []).some((f) => f.toString() === userId),
    theyFollowMe: (recipient.following || []).some((f) => f.toString() === me),
    senderMinor: isMinor(sender.birthDate),
    recipientMinor: isMinor(recipient.birthDate),
    recipientPolicy: recipient.dmPolicy || "everyone",
  });
  if (!decision.allowed) throw new HttpError(403, REASON_MESSAGES[decision.reason]);

  const conv = await Conversation.create({
    participants: [me, userId],
    status: decision.status,
    requestedBy: decision.status === "request" ? me : null,
  });
  await conv.populate("participants", "username avatar");
  res.status(201).json(formatConversation(conv, me));
});

exports.getConversation = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user.id);
  res.json(formatConversation(conv, req.user.id));
});

// ---------------- Messages ----------------
exports.listMessages = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user.id);
  const { limit, before } = parsePagination(req.query, { defaultLimit: 40, maxLimit: 100 });
  const filter = { conversation: conv._id };
  if (before) filter.createdAt = { $lt: before };
  const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(limit + 1).lean();
  const hasMore = messages.length > limit;
  const items = messages.slice(0, limit).reverse();
  res.json({ items, nextCursor: hasMore ? items[0].createdAt : null });
});

/** Ajoute un message (utilisé par l'API et par la continuité des confidences). */
async function appendMessage(conv, senderId, text, { notifyPush = true } = {}) {
  const message = await Message.create({ conversation: conv._id, sender: senderId, text });
  const other = otherOf(conv, senderId);
  const otherId = (other._id || other).toString();

  conv.lastMessage = { text: text.slice(0, 140), sender: senderId, at: message.createdAt };
  conv.unread.set(otherId, (conv.unread.get(otherId) || 0) + 1);
  conv.hiddenFor = [];
  await conv.save();

  const payload = { conversationId: conv._id.toString(), message: message.toObject() };
  emitToUser(otherId, "dm:message", payload);
  emitToUser(senderId.toString(), "dm:message", payload);
  if (notifyPush) {
    const sender = await User.findById(senderId).select("username").lean();
    pushDirectMessage(otherId, sender, conv._id, text.slice(0, 120));
  }
  return message;
}
exports.appendMessage = appendMessage;

exports.sendMessage = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const text = (req.body.text || "").trim();
  if (!text) throw new HttpError(400, "Message vide");
  if (text.length > 2000) throw new HttpError(400, "2000 caractères maximum");

  const conv = await loadConversation(req.params.id, me);
  const other = otherOf(conv, me);
  if (await isBlockedBetween(me, other._id)) throw new HttpError(403, REASON_MESSAGES.blocked);

  if (conv.status === "request") {
    if (conv.requestedBy?.toString() === me) {
      const sent = await Message.countDocuments({ conversation: conv._id, sender: me });
      if (sent >= MAX_PENDING_REQUEST_MESSAGES) {
        throw new HttpError(403, "Attends que cette personne accepte ta demande pour envoyer d'autres messages");
      }
    } else {
      // Répondre à une demande revient à l'accepter.
      conv.status = "active";
      conv.requestedBy = null;
    }
  }

  const message = await appendMessage(conv, me, text);
  res.status(201).json(message);
});

exports.acceptRequest = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user.id);
  if (conv.status !== "request" || conv.requestedBy?.toString() === req.user.id) throw new HttpError(400, "Aucune demande à accepter");
  conv.status = "active";
  conv.requestedBy = null;
  await conv.save();
  const other = otherOf(conv, req.user.id);
  emitToUser(other._id.toString(), "dm:accepted", { conversationId: conv._id.toString() });
  res.json(formatConversation(conv, req.user.id));
});

// Refuser une demande la supprime ; sinon on masque simplement la conversation pour soi.
exports.removeConversation = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const conv = await loadConversation(req.params.id, me);
  if (conv.status === "request" && conv.requestedBy?.toString() !== me) {
    await Message.deleteMany({ conversation: conv._id });
    await conv.deleteOne();
    return res.json({ message: "Demande refusée" });
  }
  conv.hiddenFor.addToSet(me);
  await conv.save();
  res.json({ message: "Conversation masquée" });
});

exports.markRead = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const conv = await loadConversation(req.params.id, me);
  conv.unread.set(me, 0);
  await conv.save();
  const other = otherOf(conv, me);
  emitToUser(other._id.toString(), "dm:read", { conversationId: conv._id.toString(), readAt: new Date() });
  res.json({ ok: true });
});
