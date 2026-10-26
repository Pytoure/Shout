// Suppression d'un écho avec ses effets de bord (compteurs, réponses, temps réel).
const Comment = require("../models/Comment");
const Shout = require("../models/Shout");
const { getIo } = require("../socket");

async function removeComment(comment) {
  let removed = 1;
  if (comment.parent) {
    await Comment.updateOne({ _id: comment.parent, repliesCount: { $gt: 0 } }, { $inc: { repliesCount: -1 } });
  } else {
    // Un écho supprimé emporte ses réponses.
    const { deletedCount } = await Comment.deleteMany({ parent: comment._id });
    removed += deletedCount || 0;
  }
  await Comment.deleteOne({ _id: comment._id });
  await Shout.updateOne({ _id: comment.shout }, [{ $set: { commentsCount: { $max: [0, { $subtract: ["$commentsCount", removed] }] } } }]);

  const io = getIo();
  io.to(`shout:${comment.shout}`).emit("commentRemoved", { shoutId: comment.shout, commentId: comment._id, parent: comment.parent || null });
  io.emit("shoutStats", { shoutId: comment.shout.toString(), delta: -removed });
  return removed;
}

module.exports = { removeComment };
