const Post = require("../models/Post");
const PostComment = require("../models/PostComment");
const { getIo } = require("../socket");
const { notify } = require("../utils/notify");
const { getHiddenUserIds, isBlockedBetween } = require("../services/blocks");
const { containsAbuse } = require("../services/textSafety");
const { removePostComment, syncCommentsCount } = require("../services/postComments");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const format = (c, viewerId, ownerId) => {
  const o = c.toObject ? c.toObject() : c;
  const authorId = String(o.user?._id || o.user);
  return {
    _id: o._id,
    post: o.post,
    content: o.content,
    createdAt: o.createdAt,
    user: o.user && o.user.username ? { _id: o.user._id, username: o.user.username, avatar: o.user.avatar } : null,
    isMine: Boolean(viewerId && authorId === viewerId),
    canDelete: Boolean(viewerId && (authorId === viewerId || viewerId === ownerId)),
  };
};

async function loadPost(id) {
  if (!isValidId(id)) throw new HttpError(404, "Post introuvable");
  const post = await Post.findById(id).select("userId hidden");
  if (!post || post.hidden) throw new HttpError(404, "Post introuvable");
  return post;
}

// Les plus récents d'abord (comme RedNote / Instagram) ; ?before=<date> pour la suite.
exports.list = asyncHandler(async (req, res) => {
  const post = await loadPost(req.params.id);
  const hidden = await getHiddenUserIds(req.user?.id);
  const { limit, before } = parsePagination(req.query, { defaultLimit: 30, maxLimit: 60 });
  const filter = { post: post._id, hidden: { $ne: true }, ...(hidden.size ? { user: { $nin: [...hidden] } } : {}) };
  if (before) filter.createdAt = { $lt: before };
  const rows = await PostComment.find(filter).sort({ createdAt: -1 }).limit(limit + 1).populate("user", "username avatar");
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map((c) => format(c, req.user?.id, String(post.userId)));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

exports.create = asyncHandler(async (req, res) => {
  const post = await loadPost(req.params.id);
  const content = (req.body.content || "").trim();
  if (!content) throw new HttpError(400, "Ton commentaire est vide");
  if (content.length > 500) throw new HttpError(400, "500 caractères maximum");
  if (containsAbuse(content)) throw new HttpError(400, "Ton message contient des propos blessants. Shout est un espace bienveillant.");
  if (await isBlockedBetween(req.user.id, post.userId)) throw new HttpError(403, "Action non autorisée");

  const comment = await PostComment.create({ post: post._id, user: req.user.id, content });
  await comment.populate("user", "username avatar");
  const ownerId = String(post.userId);
  const commentsCount = await syncCommentsCount(post._id); // diffuse aussi le compteur exact

  getIo().to(`post:${post._id}`).emit("postComment:new", { ...format(comment, null, ownerId), authorId: req.user.id, commentsCount });
  notify({
    userId: ownerId,
    sender: req.user,
    type: "comment",
    data: { target: "post", preview: content.slice(0, 80) },
    link: `/videos?v=${post._id}`,
    groupKey: `comment:post:${post._id}`,
  });
  res.status(201).json({ ...format(comment, req.user.id, ownerId), commentsCount });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.commentId)) throw new HttpError(404, "Commentaire introuvable");
  const comment = await PostComment.findById(req.params.commentId);
  if (!comment) throw new HttpError(404, "Commentaire introuvable");
  const post = await Post.findById(comment.post).select("userId");
  const allowed = String(comment.user) === req.user.id || (post && String(post.userId) === req.user.id);
  if (!allowed) throw new HttpError(403, "Action non autorisée");
  const commentsCount = await removePostComment(comment);
  res.json({ message: "Commentaire supprimé", commentsCount });
});
