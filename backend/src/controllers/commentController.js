const Comment = require("../models/Comment");
const Shout = require("../models/Shout");
const { getIo } = require("../socket");
const { notify } = require("../utils/notify");
const { getHiddenUserIds, isBlockedBetween } = require("../services/blocks");
const { containsAbuse } = require("../services/textSafety");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

// L'auteur d'un écho anonyme n'est visible que de lui-même.
const formatComment = (c, viewerId, shoutOwnerId) => {
  const o = c.toObject ? c.toObject() : c;
  const authorId = (o.user?._id || o.user)?.toString();
  const mine = viewerId && authorId === viewerId;
  return {
    _id: o._id,
    shout: o.shout,
    content: o.content,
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
  const filter = { shout: id, hidden: { $ne: true }, ...(hiddenUsers.size ? { user: { $nin: [...hiddenUsers] } } : {}) };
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
  if (!content) throw new HttpError(400, "Ton écho est vide");
  if (content.length > 500) throw new HttpError(400, "500 caractères maximum");
  if (containsAbuse(content)) {
    throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");
  }

  const shout = await Shout.findById(id).select("user hidden commentsDisabled");
  if (!shout || shout.hidden) throw new HttpError(404, "Shout introuvable");
  if (shout.commentsDisabled) throw new HttpError(403, "L'auteur a désactivé les échos sur ce shout");
  if (await isBlockedBetween(req.user.id, shout.user)) throw new HttpError(403, "Action non autorisée");

  const comment = await Comment.create({ shout: id, user: req.user.id, content, anonymous: Boolean(req.body.anonymous) });
  await Shout.updateOne({ _id: id }, { $inc: { commentsCount: 1 } });
  await comment.populate("user", "username avatar");

  const ownerId = shout.user.toString();
  const io = getIo();
  // Diffusion aux personnes qui regardent ce shout (l'auteur est masqué si anonyme).
  // Diffusé à tous les lecteurs, y compris les autres appareils de l'auteur (dédoublonné côté client).
  io.to(`shout:${id}`).emit("commentAdded", { ...formatComment(comment, null, ownerId), authorId: req.user.id });
  io.emit("shoutStats", { shoutId: id, delta: 1 });

  notify({
    userId: ownerId,
    sender: req.user,
    type: "comment",
    data: { preview: content.slice(0, 80), anonymous: comment.anonymous },
    link: `/shout/${id}`,
    groupKey: `comment:${id}`,
  });

  res.status(201).json(formatComment(comment, req.user.id, ownerId));
});

exports.deleteComment = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.commentId)) throw new HttpError(404, "Écho introuvable");
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) throw new HttpError(404, "Écho introuvable");
  const shout = await Shout.findById(comment.shout).select("user");
  const allowed = comment.user.toString() === req.user.id || shout?.user.toString() === req.user.id;
  if (!allowed) throw new HttpError(403, "Action non autorisée");

  await comment.deleteOne();
  await Shout.updateOne({ _id: comment.shout, commentsCount: { $gt: 0 } }, { $inc: { commentsCount: -1 } });
  getIo().to(`shout:${comment.shout}`).emit("commentRemoved", { shoutId: comment.shout, commentId: comment._id });
  getIo().emit("shoutStats", { shoutId: comment.shout.toString(), delta: -1 });
  res.json({ message: "Écho supprimé" });
});
