// Cercles : salons de discussion en temps réel (texte et vocal), créés par les membres.
const Circle = require("../models/Circle");
const CircleMessage = require("../models/CircleMessage");
const User = require("../models/User");
const { getIo, emitToUser, circleOnline } = require("../socket");
const { containsAbuse, showsDistress } = require("../services/textSafety");
const { parseVoice } = require("../services/voice");
const { isStaff } = require("../services/accountStatus");
const { MAX_ACTIVE_CREATED, audienceOf, memberOf, isHost, isMuted, canJoin, nextHost, sameId } = require("../services/circles");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

const EMOTIONS = Circle.schema.path("emotion").enumValues;
const PAGE = 40;
const room = (id) => `circle:${id}`;

async function viewer(req) {
  const me = await User.findById(req.user.id).select("birthDate").lean();
  return { userId: req.user.id, audience: audienceOf(me?.birthDate), staff: isStaff(req.user.role) };
}

async function loadCircle(id) {
  if (!isValidId(id)) throw new HttpError(404, "Cercle introuvable");
  const circle = await Circle.findById(id);
  if (!circle) throw new HttpError(404, "Cercle introuvable");
  return circle;
}

const canManage = (circle, req) => isHost(circle, req.user.id) || isStaff(req.user.role);

function summary(circle, v) {
  const me = memberOf(circle, v.userId);
  return {
    _id: circle._id,
    title: circle.title,
    description: circle.description,
    emotion: circle.emotion,
    anonymous: circle.anonymous,
    status: circle.status,
    membersCount: circle.members.length,
    maxMembers: circle.maxMembers,
    online: circleOnline(circle._id.toString()),
    messagesCount: circle.messagesCount,
    lastActivityAt: circle.lastActivityAt,
    createdAt: circle.createdAt,
    isMember: Boolean(me),
    isHost: me?.role === "host",
  };
}

/** Auteur d'un message tel qu'il est montré à tous (anonyme : numéro de membre seulement). */
function authorOf(circle, userDoc) {
  if (!userDoc) return { alias: null, user: null, host: false };
  const member = memberOf(circle, userDoc._id || userDoc);
  if (circle.anonymous) return { alias: member?.alias ?? null, user: null, host: member?.role === "host" };
  return {
    alias: null,
    user: userDoc.username ? { _id: userDoc._id, username: userDoc.username, avatar: userDoc.avatar } : null,
    host: member?.role === "host",
  };
}

const formatMessage = (circle, m) => ({
  _id: m._id,
  circle: circle._id,
  text: m.text,
  audio: m.audio,
  audioDuration: m.audioDuration,
  createdAt: m.createdAt,
  author: authorOf(circle, m.user),
});

// ---------------------------------------------------------------- Liste et création
exports.listCircles = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const filter = { status: "active", hidden: false, audience: v.audience };
  if (req.query.mine === "1") filter["members.user"] = v.userId;
  if (EMOTIONS.includes(req.query.emotion)) filter.emotion = req.query.emotion;
  const q = (req.query.q || "").trim();
  if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

  const circles = await Circle.find(filter).sort({ lastActivityAt: -1 }).limit(60);
  const items = circles.map((c) => summary(c, v));
  // Les cercles où je suis d'abord, puis ceux où il se passe quelque chose maintenant.
  items.sort((a, b) => Number(b.isMember) - Number(a.isMember) || b.online - a.online || new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
  res.json(items);
});

exports.createCircle = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const title = (req.body.title || "").trim();
  const description = (req.body.description || "").trim();
  if (title.length < 3 || title.length > 60) throw new HttpError(400, "Le nom du cercle doit faire entre 3 et 60 caractères");
  if (description.length > 200) throw new HttpError(400, "200 caractères maximum pour la description");
  if (containsAbuse(`${title} ${description}`)) throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");

  const active = await Circle.countDocuments({ creator: v.userId, status: "active" });
  if (active >= MAX_ACTIVE_CREATED) throw new HttpError(429, "Tu as déjà 3 cercles actifs. Ferme-en un pour en créer un nouveau.");

  const circle = await Circle.create({
    title,
    description,
    emotion: EMOTIONS.includes(req.body.emotion) ? req.body.emotion : "autre",
    anonymous: Boolean(req.body.anonymous),
    audience: v.audience,
    creator: v.userId,
    aliasSeq: 1,
    members: [{ user: v.userId, role: "host", alias: 1 }],
  });
  res.status(201).json(summary(circle, v));
});

// ---------------------------------------------------------------- Détail, adhésion
exports.getCircle = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const circle = await loadCircle(req.params.id);
  if ((circle.audience !== v.audience || circle.hidden) && !v.staff) throw new HttpError(404, "Cercle introuvable");
  await circle.populate("members.user", "username avatar");

  const me = memberOf(circle, v.userId);
  const manage = canManage(circle, req);
  const members = circle.members.map((m) => ({
    alias: m.alias,
    role: m.role,
    joinedAt: m.joinedAt,
    muted: isMuted(m),
    isMe: sameId(m.user, v.userId),
    // Dans un cercle anonyme, seuls l'hôte et l'équipe voient qui est qui (pour modérer).
    user: !circle.anonymous || manage || sameId(m.user, v.userId) ? { _id: m.user._id, username: m.user.username, avatar: m.user.avatar } : null,
  }));

  res.json({
    ...summary(circle, v),
    members,
    me: me ? { alias: me.alias, role: me.role, muted: isMuted(me), mutedUntil: me.mutedUntil } : null,
    canManage: manage,
    banned: (circle.banned || []).some((b) => sameId(b, v.userId)),
  });
});

exports.joinCircle = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const circle = await loadCircle(req.params.id);
  const check = canJoin(circle, v);
  if (!check.ok) {
    const messages = {
      closed: "Ce cercle est fermé",
      audience: "Cercle introuvable",
      banned: "Tu ne peux plus rejoindre ce cercle",
      full: "Ce cercle est complet",
    };
    throw new HttpError(check.reason === "audience" ? 404 : 403, messages[check.reason]);
  }
  if (!check.already) {
    // Ajout atomique : évite de dépasser la limite si plusieurs personnes rejoignent en même temps.
    const updated = await Circle.findOneAndUpdate(
      { _id: circle._id, "members.user": { $ne: v.userId }, [`members.${circle.maxMembers - 1}`]: { $exists: false } },
      { $inc: { aliasSeq: 1 } },
      { new: true }
    );
    if (!updated) throw new HttpError(403, "Ce cercle est complet");
    await Circle.updateOne(
      { _id: circle._id, "members.user": { $ne: v.userId } },
      { $push: { members: { user: v.userId, role: "member", alias: updated.aliasSeq } } }
    );
    const fresh = await Circle.findById(circle._id);
    getIo().to(room(circle._id)).emit("circle:members", { circleId: circle._id.toString(), membersCount: fresh.members.length });
    return res.json(summary(fresh, v));
  }
  res.json(summary(circle, v));
});

exports.leaveCircle = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const circle = await loadCircle(req.params.id);
  const me = memberOf(circle, v.userId);
  if (!me) return res.json({ message: "Tu as quitté le cercle" });

  if (me.role === "host") {
    const heir = nextHost(circle.members, v.userId);
    if (heir) heir.role = "host";
    else circle.status = "archived";
  }
  circle.members = circle.members.filter((m) => !sameId(m.user, v.userId));
  await circle.save();
  getIo().in(`user:${v.userId}`).socketsLeave(room(circle._id));
  getIo().to(room(circle._id)).emit("circle:members", { circleId: circle._id.toString(), membersCount: circle.members.length });
  res.json({ message: "Tu as quitté le cercle" });
});

// ---------------------------------------------------------------- Messages
exports.listMessages = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const circle = await loadCircle(req.params.id);
  if (!memberOf(circle, v.userId) && !v.staff) throw new HttpError(403, "Rejoins le cercle pour lire la discussion");

  const filter = { circle: circle._id, hidden: false };
  const before = req.query.before ? new Date(req.query.before) : null;
  if (before && !isNaN(before)) filter.createdAt = { $lt: before };
  const rows = await CircleMessage.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).populate("user", "username avatar").lean();
  const hasMore = rows.length > PAGE;
  const items = rows.slice(0, PAGE).reverse().map((m) => formatMessage(circle, m));
  res.json({ items, nextCursor: hasMore ? items[0].createdAt : null });
});

exports.sendMessage = asyncHandler(async (req, res) => {
  const v = await viewer(req);
  const circle = await loadCircle(req.params.id);
  const me = memberOf(circle, v.userId);
  if (!me) throw new HttpError(403, "Rejoins le cercle pour participer");
  if (circle.status !== "active" || circle.hidden) throw new HttpError(403, "Ce cercle est fermé");
  if (isMuted(me)) throw new HttpError(403, "L'hôte t'a rendu muet pour le moment");

  const text = (req.body.text || "").trim();
  const voice = parseVoice(req.body);
  if (voice?.error) throw new HttpError(400, voice.error);
  if (!text && !voice) throw new HttpError(400, "Message vide");
  if (text.length > 1000) throw new HttpError(400, "1000 caractères maximum");
  if (text && containsAbuse(text)) throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");

  const message = await CircleMessage.create({ circle: circle._id, user: v.userId, text, ...(voice || {}) });
  await Circle.updateOne({ _id: circle._id }, { $set: { lastActivityAt: new Date() }, $inc: { messagesCount: 1 } });
  await message.populate("user", "username avatar");

  const payload = formatMessage(circle, message.toObject());
  getIo().to(room(circle._id)).emit("circle:message", payload);
  // Signal de détresse : on oriente la personne vers de l'aide, sans bloquer son message.
  res.status(201).json({ ...payload, support: Boolean(text && showsDistress(text)) });
});

exports.deleteMessage = asyncHandler(async (req, res) => {
  const circle = await loadCircle(req.params.id);
  if (!isValidId(req.params.messageId)) throw new HttpError(404, "Message introuvable");
  const message = await CircleMessage.findOne({ _id: req.params.messageId, circle: circle._id });
  if (!message) throw new HttpError(404, "Message introuvable");
  if (!sameId(message.user, req.user.id) && !canManage(circle, req)) throw new HttpError(403, "Action non autorisée");
  await message.deleteOne();
  getIo().to(room(circle._id)).emit("circle:messageRemoved", { circleId: circle._id.toString(), messageId: message._id.toString() });
  res.json({ message: "Message supprimé" });
});

// ---------------------------------------------------------------- Outils de l'hôte
exports.moderateMember = asyncHandler(async (req, res) => {
  const circle = await loadCircle(req.params.id);
  if (!canManage(circle, req)) throw new HttpError(403, "Action non autorisée");
  const alias = Number(req.params.alias);
  const target = circle.members.find((m) => m.alias === alias);
  if (!target) throw new HttpError(404, "Membre introuvable");
  if (target.role === "host" && !isStaff(req.user.role)) throw new HttpError(403, "Action non autorisée");
  const targetId = target.user.toString();

  const { action } = req.params;
  if (action === "mute") target.mutedUntil = new Date(Date.now() + 60 * 60 * 1000);
  else if (action === "unmute") target.mutedUntil = null;
  else if (action === "remove") {
    circle.members = circle.members.filter((m) => m.alias !== alias);
    circle.banned.addToSet(target.user);
  } else throw new HttpError(400, "Action invalide");
  await circle.save();

  if (action === "remove") {
    getIo().in(`user:${targetId}`).socketsLeave(room(circle._id));
    emitToUser(targetId, "circle:removed", { circleId: circle._id.toString() });
    getIo().to(room(circle._id)).emit("circle:members", { circleId: circle._id.toString(), membersCount: circle.members.length });
  } else {
    emitToUser(targetId, "circle:muted", { circleId: circle._id.toString(), mutedUntil: target.mutedUntil });
  }
  res.json({ message: action === "remove" ? "Membre retiré du cercle" : action === "mute" ? "Membre rendu muet pour 1 heure" : "Le membre peut de nouveau écrire" });
});

exports.updateCircle = asyncHandler(async (req, res) => {
  const circle = await loadCircle(req.params.id);
  if (!canManage(circle, req)) throw new HttpError(403, "Action non autorisée");
  const title = req.body.title !== undefined ? String(req.body.title).trim() : circle.title;
  const description = req.body.description !== undefined ? String(req.body.description).trim() : circle.description;
  if (title.length < 3 || title.length > 60) throw new HttpError(400, "Le nom du cercle doit faire entre 3 et 60 caractères");
  if (description.length > 200) throw new HttpError(400, "200 caractères maximum pour la description");
  if (containsAbuse(`${title} ${description}`)) throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");
  circle.title = title;
  circle.description = description;
  await circle.save();
  getIo().to(room(circle._id)).emit("circle:updated", { circleId: circle._id.toString(), title, description });
  res.json({ message: "Cercle mis à jour" });
});

exports.closeCircle = asyncHandler(async (req, res) => {
  const circle = await loadCircle(req.params.id);
  if (!canManage(circle, req)) throw new HttpError(403, "Action non autorisée");
  circle.status = "archived";
  await circle.save();
  getIo().to(room(circle._id)).emit("circle:closed", { circleId: circle._id.toString() });
  res.json({ message: "Cercle fermé" });
});
