const Report = require("../models/Report");
const Shout = require("../models/Shout");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const User = require("../models/User");
const Message = require("../models/Message");
const AdminAction = require("../models/AdminAction");
const Circle = require("../models/Circle");
const CircleMessage = require("../models/CircleMessage");
const PostComment = require("../models/PostComment");
const { removePostComment, hidePostComment, syncCommentsCount } = require("../services/postComments");
const { removeComment } = require("../services/comments");
const { getIo } = require("../socket");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

const AUTO_HIDE_THRESHOLD = 3; // signalements distincts avant masquage automatique
const MODELS = { shout: Shout, comment: Comment, post: Post, circle: Circle, circle_message: CircleMessage, post_comment: PostComment };
const OWNER_FIELD = { shout: "user", comment: "user", post: "userId", message: "sender", circle: "creator", circle_message: "user", post_comment: "user" };

/** Retire en direct un contenu masqué ou supprimé des écrans ouverts. */
function announceRemoval(type, doc) {
  if (!doc) return;
  const io = getIo();
  if (type === "shout") io.emit("shoutDeleted", { shoutId: String(doc._id) });
  if (type === "circle_message") io.to(`circle:${doc.circle}`).emit("circle:messageRemoved", { circleId: String(doc.circle), messageId: String(doc._id) });
  if (type === "circle") io.to(`circle:${doc._id}`).emit("circle:closed", { circleId: String(doc._id) });
  if (type === "post_comment") hidePostComment(doc).catch(() => {});
}
exports.announceRemoval = announceRemoval;

async function findTarget(type, id) {
  if (type === "user") return User.findById(id).select("_id");
  if (type === "message") return Message.findById(id).select("sender");
  return MODELS[type].findById(id);
}

exports.createReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, reason, details } = req.body;
  if (!Report.TARGET_TYPES.includes(targetType) || !isValidId(targetId)) throw new HttpError(400, "Signalement invalide");
  if (!Report.REASONS.includes(reason)) throw new HttpError(400, "Choisis une raison");

  const target = await findTarget(targetType, targetId);
  if (!target) throw new HttpError(404, "Contenu introuvable");
  const targetUser = targetType === "user" ? target._id : target[OWNER_FIELD[targetType]];
  if (targetUser?.toString() === req.user.id) throw new HttpError(400, "Tu ne peux pas te signaler toi-même");

  try {
    await Report.create({
      reporter: req.user.id,
      targetType,
      targetId,
      targetUser,
      reason,
      details: (details || "").slice(0, 500),
    });
  } catch (err) {
    if (err.code === 11000) return res.json({ message: "Merci, nous avons déjà reçu ton signalement" });
    throw err;
  }

  // Masquage automatique après plusieurs signalements, en attendant la modération.
  if (MODELS[targetType]) {
    const updated = await MODELS[targetType].findByIdAndUpdate(targetId, { $inc: { reportsCount: 1 } }, { new: true });
    const urgent = reason === "minor_safety" || reason === "self_harm";
    if (updated && !updated.hidden && (updated.reportsCount >= AUTO_HIDE_THRESHOLD || (urgent && updated.reportsCount >= 2))) {
      updated.hidden = true;
      await updated.save();
      announceRemoval(targetType, updated);
    }
  }

  res.status(201).json({ message: "Merci, notre équipe va examiner ce signalement" });
});

// ---------------- Administration (console : /api/admin/reports/:id/resolve) ----------------
exports.resolveReport = asyncHandler(async (req, res) => {
  const { action, note } = req.body; // dismiss | hide | restore | delete
  if (!["dismiss", "hide", "restore", "delete"].includes(action)) throw new HttpError(400, "Action invalide");
  const report = await Report.findById(req.params.id);
  if (!report) throw new HttpError(404, "Signalement introuvable");
  const Model = MODELS[report.targetType];
  if (Model && action === "hide") {
    announceRemoval(report.targetType, await Model.findByIdAndUpdate(report.targetId, { hidden: true }));
  }
  if (Model && action === "restore") {
    const doc = await Model.findByIdAndUpdate(report.targetId, { hidden: false, reportsCount: 0 });
    if (doc && report.targetType === "post_comment") await syncCommentsCount(doc.post);
  }
  if (report.targetType === "post_comment" && action === "delete") {
    const doc = await PostComment.findById(report.targetId);
    if (doc) await removePostComment(doc);
  } else if (report.targetType === "comment" && action === "delete") {
    const doc = await Comment.findById(report.targetId);
    if (doc) await removeComment(doc);
  } else if (Model && action === "delete") {
    const doc = await Model.findByIdAndDelete(report.targetId);
    if (doc && report.targetType === "shout") await Comment.deleteMany({ shout: doc._id });
    if (doc && report.targetType === "circle") await CircleMessage.deleteMany({ circle: doc._id });
    announceRemoval(report.targetType, doc);
  }
  if (report.targetType === "message" && action === "delete") await Message.deleteOne({ _id: report.targetId });

  // Une décision s'applique à tous les signalements du même contenu.
  const { modifiedCount } = await Report.updateMany(
    { targetType: report.targetType, targetId: report.targetId, status: "open" },
    { status: action === "dismiss" || action === "restore" ? "dismissed" : "resolved", resolution: action }
  );
  await AdminAction.create({
    actor: req.user.id,
    action: `report.${action}`,
    targetType: report.targetType,
    targetId: report.targetId,
    reason: (note || "").slice(0, 500),
    meta: { reason: report.reason, reports: modifiedCount, targetUser: report.targetUser },
  }).catch(() => {});
  res.json({ message: "Signalement traité" });
});
