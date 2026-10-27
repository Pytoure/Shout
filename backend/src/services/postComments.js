// Suppression d'un commentaire de publication avec ses effets de bord (compteur, temps réel).
const PostComment = require("../models/PostComment");
const Post = require("../models/Post");
const { getIo } = require("../socket");

async function removePostComment(comment) {
  await PostComment.deleteOne({ _id: comment._id });
  await Post.updateOne({ _id: comment.post }, [{ $set: { commentsCount: { $max: [0, { $subtract: ["$commentsCount", 1] }] } } }]);
  getIo().to(`post:${comment.post}`).emit("postComment:removed", { postId: String(comment.post), commentId: String(comment._id) });
}

module.exports = { removePostComment };
