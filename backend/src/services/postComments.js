// Compteur de commentaires des publications : toujours recalculé à partir des commentaires
// visibles (jamais de +1 / -1 qui dérivent), puis diffusé à tous les écrans ouverts.
const PostComment = require("../models/PostComment");
const Post = require("../models/Post");
const { getIo } = require("../socket");

/** Recalcule et diffuse le nombre de commentaires visibles d'une publication. */
async function syncCommentsCount(postId) {
  const commentsCount = await PostComment.countDocuments({ post: postId, hidden: { $ne: true } });
  await Post.updateOne({ _id: postId }, { $set: { commentsCount } });
  getIo()?.emit("postStats", { postId: String(postId), commentsCount });
  return commentsCount;
}

async function removePostComment(comment) {
  await PostComment.deleteOne({ _id: comment._id });
  getIo().to(`post:${comment.post}`).emit("postComment:removed", { postId: String(comment.post), commentId: String(comment._id) });
  return syncCommentsCount(comment.post);
}

/** Commentaire masqué (modération) : il disparaît des écrans et du compteur. */
async function hidePostComment(comment) {
  getIo().to(`post:${comment.post}`).emit("postComment:removed", { postId: String(comment.post), commentId: String(comment._id) });
  return syncCommentsCount(comment.post);
}

/** Au démarrage : remet d'aplomb les compteurs qui auraient dérivé (anciennes versions). */
async function repairCommentCounts() {
  const rows = await PostComment.aggregate([{ $match: { hidden: { $ne: true } } }, { $group: { _id: "$post", n: { $sum: 1 } } }]);
  const real = new Map(rows.map((r) => [String(r._id), r.n]));
  const posts = await Post.find({ $or: [{ commentsCount: { $gt: 0 } }, { _id: { $in: rows.map((r) => r._id) } }] }).select("commentsCount").lean();
  const ops = posts
    .filter((p) => (p.commentsCount || 0) !== (real.get(String(p._id)) || 0))
    .map((p) => ({ updateOne: { filter: { _id: p._id }, update: { $set: { commentsCount: real.get(String(p._id)) || 0 } } } }));
  if (ops.length) {
    await Post.bulkWrite(ops, { ordered: false });
    console.log(`🔧 Commentaires : ${ops.length} compteur(s) corrigé(s)`);
  }
  return ops.length;
}

module.exports = { syncCommentsCount, removePostComment, hidePostComment, repairCommentCounts };
