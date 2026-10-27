const Comment = require("../models/Comment");
const Shout = require("../models/Shout");
const { getIo } = require("../socket");
const { notify } = require("../utils/notify");
const { getHiddenUserIds, isBlockedBetween } = require("../services/blocks");
const { containsAbuse } = require("../services/textSafety");
const { parseVoice } = require("../services/voice");
const { removeComment } = require("../services/comments");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

// L'auteur d'un écho anonyme n'est visible que de lui-même.
const formatComment = (c, viewerId, shoutOwnerId) => {
  const o = c.toObject ? c.toObject() : c;
  const authorId = (o.user?._id || o.user)?.toString();
  const mine = viewerId && authorId === viewerId;
  return {
    _id: o._id,
    shout: o.shout,
    content: o.content || "",
    audio: o.audio || null,
    audioDuration: o.audioDuration || null,
    parent: o.parent || null,
    repliesCount: o.repliesCount || 0,
    anonymous: o.anonymous,
    createdAt: o.createdAt,
    user: o.anonymous && !mine ? null : o.user,
    isMine: Boolean(mine),
    canDelete: Boolean(mine || (viewerId && viewerId === shoutOwnerId)),
  };
};

exports.listComments = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) throw new HttpError(404, "Shout introuvable");
  const shout = await Shout.findById(id).select("user hidden commentsDisabled").lean();
  if (!shout || shout.hidden) throw new HttpError(404, "Shout introuvable");

  const hiddenUsers = await getHiddenUserIds(req.user?.id);
  const { limit, before } = parsePagination(req.query, { defaultLimit: 30, maxLimit: 100 });
  // Échos de premier niveau ; les réponses se chargent à la demande (?parent=<écho>).
  const parent = isValidId(req.query.parent) ? req.query.parent : null;
  const filter = { shout: id, parent, hidden: { $ne: true }, ...(hiddenUsers.size ? { user: { $nin: [...hiddenUsers] } } : {}) };
  if (before) filter.createdAt = { $gt: before }; // ordre chronologique : on avance dans le temps

  const comments = await Comment.find(filter).sort({ createdAt: 1 }).limit(limit + 1).populate("user", "username avatar");
  const hasMore = comments.length > limit;
  const items = comments.slice(0, limit).map((c) => formatComment(c, req.user?.id, shout.user.toString()));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null, commentsDisabled: shout.commentsDisabled });
});

exports.createComment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) throw new HttpError(404, "Shout introuvable");
  const content = (req.body.content || "").trim();
  const voice = parseVoice(req.body);
  if (voice?.error) throw new HttpError(400, voice.error);
  if (!content && !voice) throw new HttpError(400, "Ton écho est vide");
  if (content.length > 500) throw new HttpError(400, "500 caractères maximum");
  if (containsAbuse(content)) {
    throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");
  }

  const shout = await Shout.findById(id).select("user anonymous hidden commentsDisabled");
  if (!shout || shout.hidden) throw new HttpError(404, "Shout introuvable");
  if (shout.commentsDisabled) throw new HttpError(403, "L'auteur a désactivé les échos sur ce shout");
  if (await isBlockedBetween(req.user.id, shout.user)) throw new HttpError(403, "Action non autorisée");

  // Réponse : toujours rattachée à l'écho de premier niveau (un seul niveau d'imbrication).
  let parent = null;
  if (req.body.parentId) {
    if (!isValidId(req.body.parentId)) throw new HttpError(404, "Écho introuvable");
    const p = await Comment.findById(req.body.parentId).select("shout parent user hidden anonymous");
    if (!p || p.hidden || p.shout.toString() !== id) throw new HttpError(404, "Écho introuvable");
    parent = p.parent ? await Comment.findById(p.parent).select("shout user anonymous") : p;
    if (!parent) throw new HttpError(404, "Écho introuvable");
    if (await isBlockedBetween(req.user.id, p.user)) throw new HttpError(403, "Action non autorisée");
    req.replyTo = p;
  }

  const comment = await Comment.create({
    shout: id,
    user: req.user.id,
    content,
    ...(voice || {}),
    parent: parent?._id || null,
    // L'auteur d'un shout anonyme reste anonyme quand il répond sous son propre shout.
    anonymous: Boolean(req.body.anonymous) || (shout.anonymous && shout.user.toString() === req.user.id),
  });
  if (parent) await Comment.updateOne({ _id: parent._id }, { $inc: { repliesCount: 1 } });
  await Shout.updateOne({ _id: id }, { $inc: { commentsCount: 1 } });
  await comment.populate("user", "username avatar");

  const ownerId = shout.user.toString();
  const io = getIo();
  // Diffusion aux personnes qui regardent ce shout (l'auteur est masqué si anonyme).
  // Diffusé à tous les lecteurs, y compris les autres appareils de l'auteur (dédoublonné côté client).
  // Écho anonyme : l'identifiant de l'auteur ne part que vers ses propres appareils.
  const added = formatComment(comment, null, ownerId);
  if (comment.anonymous) {
    io.to(`shout:${id}`).except(`user:${req.user.id}`).emit("commentAdded", added);
    io.to(`user:${req.user.id}`).emit("commentAdded", { ...added, authorId: req.user.id });
  } else io.to(`shout:${id}`).emit("commentAdded", { ...added, authorId: req.user.id });
  io.emit("shoutStats", { shoutId: id, delta: 1 });

  const preview = content ? content.slice(0, 80) : "🎙️";
  if (req.replyTo) {
    // La personne à qui l'on répond est prévenue ; l'auteur du shout l'est aussi s'il n'est pas déjà concerné.
    notify({
      userId: req.replyTo.user.toString(),
      sender: req.user,
      type: "reply",
      data: { preview, anonymous: comment.anonymous },
      link: `/shout/${id}#echos`,
      groupKey: `reply:${parent._id}`,
    });
  }
  if (!req.replyTo || req.replyTo.user.toString() !== ownerId) {
    notify({
      userId: ownerId,
      sender: req.user,
      type: "comment",
      data: { preview, anonymous: comment.anonymous },
      link: `/shout/${id}#echos`,
      groupKey: `comment:${id}`,
    });
  }

  res.status(201).json(formatComment(comment, req.user.id, ownerId));
});

exports.deleteComment = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.commentId)) throw new HttpError(404, "Écho introuvable");
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) throw new HttpError(404, "Écho introuvable");
  const shout = await Shout.findById(comment.shout).select("user");
  const allowed = comment.user.toString() === req.user.id || shout?.user.toString() === req.user.id;
  if (!allowed) throw new HttpError(403, "Action non autorisée");

  await removeComment(comment);
  res.json({ message: "Écho supprimé" });
});
