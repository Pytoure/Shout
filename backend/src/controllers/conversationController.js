// Messagerie directe.
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");
const { emitToUser, isActive } = require("../socket");
const { pushDirectMessage } = require("../utils/notify");
const { canStartConversation, isMinor, MAX_PENDING_REQUEST_MESSAGES } = require("../services/policy");
const { isBlockedBetween } = require("../services/blocks");
const { parseVoice } = require("../services/voice");
const { messagePreview, parseMedia, receiptView, presenceView } = require("../services/directMessages");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const REASON_MESSAGES = {
  blocked: "Impossible d'envoyer un message à cette personne",
  closed: "Cette personne ne reçoit pas de messages privés",
  minor: "Pour protéger les mineurs, vous devez vous suivre mutuellement pour échanger en privé",
  following_only: "Cette personne n'accepte que les messages des personnes qu'elle suit",
};

// Champs des participants : profil public + ce qu'il faut pour la confidentialité (jamais renvoyé tel quel).
const PARTICIPANT_FIELDS = "username avatar privacy lastSeenAt";
const viewerOf = (me) => User.findById(me).select("privacy").lean();
const mapGet = (m, key) => (m instanceof Map ? m.get(key) : m?.[key]) || null;

const otherOf = (conv, me) => conv.participants.find((p) => (p._id || p).toString() !== me);

/** @param viewer le compte qui regarde (pour ses réglages de confidentialité) */
function formatConversation(conv, me, viewer) {
  const o = conv.toObject ? conv.toObject() : conv;
  const other = otherOf(o, me);
  const otherId = other?._id?.toString();
  return {
    _id: o._id,
    status: o.status,
    origin: o.origin,
    isRequest: o.status === "request" && o.requestedBy?.toString() !== me,
    pendingMine: o.status === "request" && o.requestedBy?.toString() === me,
    other: other && other.username ? { _id: other._id, username: other.username, avatar: other.avatar } : null,
    lastMessage: o.lastMessage?.at
      ? { text: o.lastMessage.text, sender: o.lastMessage.sender, at: o.lastMessage.at, audio: Boolean(o.lastMessage.audio), media: o.lastMessage.media || null }
      : null,
    unread: mapGet(o.unread, me) || 0,
    // Jusqu'où l'autre a reçu / lu mes messages (✓✓ gris / bleu).
    receipts: other?.username ? receiptView(viewer, other, { readAt: mapGet(o.readAt, otherId), deliveredAt: mapGet(o.deliveredAt, otherId) }) : null,
    presence: other?.username ? presenceView(viewer, other, { online: isActive(otherId), lastSeenAt: other.lastSeenAt }) : null,
    updatedAt: o.updatedAt,
  };
}

async function loadConversation(id, me) {
  if (!isValidId(id)) throw new HttpError(404, "Conversation introuvable");
  const conv = await Conversation.findOne({ _id: id, participants: me }).populate("participants", PARTICIPANT_FIELDS);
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

  const [convs, viewer] = await Promise.all([
    Conversation.find(filter).sort({ updatedAt: -1 }).limit(100).populate("participants", PARTICIPANT_FIELDS),
    viewerOf(me),
  ]);
  res.json(convs.map((c) => formatConversation(c, me, viewer)));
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

  const existing = await Conversation.findOne({ participants: { $all: [me, userId], $size: 2 } }).populate("participants", PARTICIPANT_FIELDS);
  if (existing) {
    if (existing.hiddenFor.some((h) => h.toString() === me)) {
      existing.hiddenFor = existing.hiddenFor.filter((h) => h.toString() !== me);
      await existing.save();
    }
    return res.json(formatConversation(existing, me, await viewerOf(me)));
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
  await conv.populate("participants", PARTICIPANT_FIELDS);
  res.status(201).json(formatConversation(conv, me, await viewerOf(me)));
});

exports.getConversation = asyncHandler(async (req, res) => {
  const [conv, viewer] = await Promise.all([loadConversation(req.params.id, req.user.id), viewerOf(req.user.id)]);
  res.json(formatConversation(conv, req.user.id, viewer));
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

/**
 * Ajoute un message (utilisé par l'API et par la continuité des confidences).
 * Le message et la conversation sont écrits en parallèle (un seul aller-retour MongoDB)
 * puis le temps réel part immédiatement : c'est ce qui rend l'affichage instantané.
 */
async function appendMessage(conv, senderId, text, { notifyPush = true, voice = null, media = null, replyTo = null, clientId = null } = {}) {
  const other = otherOf(conv, senderId);
  const otherId = (other._id || other).toString();
  const message = new Message({
    conversation: conv._id,
    sender: senderId,
    text: text || "",
    audio: voice?.audio || null,
    audioDuration: voice?.audioDuration || null,
    media,
    replyTo,
    createdAt: new Date(),
  });
  await message.validate(); // validation locale avant toute écriture

  const preview = messagePreview(message);
  const set = {
    lastMessage: { text: preview, sender: senderId, at: message.createdAt, audio: Boolean(message.audio), media: message.media?.type || null },
    hiddenFor: [],
  };
  // Réponse à une demande : la conversation devient active dans la même écriture.
  if (conv.isModified("status")) Object.assign(set, { status: conv.status, requestedBy: conv.requestedBy });
  await Promise.all([
    message.save(),
    Conversation.updateOne({ _id: conv._id }, { $set: set, $inc: { [`unread.${otherId}`]: 1 } }),
  ]);

  const payload = { conversationId: conv._id.toString(), message: { ...message.toObject(), clientId } };
  emitToUser(otherId, "dm:message", payload);
  emitToUser(senderId.toString(), "dm:message", payload);
  if (notifyPush) {
    User.findById(senderId)
      .select("username")
      .lean()
      .then((sender) => sender && pushDirectMessage(otherId, sender, conv._id, messagePreview(message, 120)))
      .catch((err) => console.error("❌ pushDirectMessage:", err.message));
  }
  return message;
}
exports.appendMessage = appendMessage;

exports.sendMessage = asyncHandler(async (req, res) => {
  const me = req.user.id;
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  const voice = parseVoice(req.body);
  if (voice?.error) throw new HttpError(400, voice.error);
  const media = parseMedia(req.body.media);
  if (media?.error) throw new HttpError(400, media.error);
  if (voice && media) throw new HttpError(400, "Données invalides");
  if (!text && !voice && !media) throw new HttpError(400, "Message vide");
  if (text.length > 2000) throw new HttpError(400, "2000 caractères maximum");
  const clientId = typeof req.body.clientId === "string" ? req.body.clientId.slice(0, 64) : null;
  const replyId = isValidId(req.body.replyTo) ? req.body.replyTo : null;

  const conv = await loadConversation(req.params.id, me);
  const other = otherOf(conv, me);
  const mustCount = conv.status === "request" && conv.requestedBy?.toString() === me;

  // Vérifications indépendantes lancées ensemble pour ne pas cumuler les allers-retours.
  const [blocked, sent, quoted] = await Promise.all([
    isBlockedBetween(me, other._id),
    mustCount ? Message.countDocuments({ conversation: conv._id, sender: me }) : 0,
    replyId ? Message.findOne({ _id: replyId, conversation: conv._id }).select("sender text audio media.type").lean() : null,
  ]);
  if (blocked) throw new HttpError(403, REASON_MESSAGES.blocked);
  if (replyId && !quoted) throw new HttpError(404, "Message introuvable");

  if (conv.status === "request") {
    if (mustCount) {
      if (sent >= MAX_PENDING_REQUEST_MESSAGES) {
        throw new HttpError(403, "Attends que cette personne accepte ta demande pour envoyer d'autres messages");
      }
    } else {
      // Répondre à une demande revient à l'accepter.
      conv.status = "active";
      conv.requestedBy = null;
    }
  }

  const replyTo = quoted
    ? { _id: quoted._id, sender: quoted.sender, text: messagePreview({ text: quoted.text }, 200), audio: Boolean(quoted.audio), media: quoted.media?.type || null }
    : null;
  const message = await appendMessage(conv, me, text, { voice, media, replyTo, clientId });
  res.status(201).json({ ...message.toObject(), clientId });
});

exports.acceptRequest = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user.id);
  if (conv.status !== "request" || conv.requestedBy?.toString() === req.user.id) throw new HttpError(400, "Aucune demande à accepter");
  conv.status = "active";
  conv.requestedBy = null;
  await conv.save();
  const other = otherOf(conv, req.user.id);
  emitToUser(other._id.toString(), "dm:accepted", { conversationId: conv._id.toString() });
  res.json(formatConversation(conv, req.user.id, await viewerOf(req.user.id)));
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
  const [conv, viewer] = await Promise.all([loadConversation(req.params.id, me), viewerOf(me)]);
  const at = new Date();
  // Lu implique distribué. Écriture atomique : pas de conflit avec un message qui arrive en même temps.
  await Conversation.updateOne(
    { _id: conv._id },
    { $set: { [`unread.${me}`]: 0 }, $max: { [`readAt.${me}`]: at, [`deliveredAt.${me}`]: at } }
  );
  const other = otherOf(conv, me);
  const otherId = other._id.toString();
  // Confirmations de lecture réciproques : rien n'est envoyé si l'un des deux les a désactivées.
  const { readAt } = receiptView(other, viewer, { readAt: at });
  emitToUser(otherId, readAt ? "dm:read" : "dm:delivered", { conversationId: conv._id.toString(), readAt, deliveredAt: at });
  res.json({ ok: true });
});
