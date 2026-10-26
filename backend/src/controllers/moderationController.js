const Report = require("../models/Report");
const Shout = require("../models/Shout");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const User = require("../models/User");
const Message = require("../models/Message");
const { getIo } = require("../socket");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

const AUTO_HIDE_THRESHOLD = 3; // signalements distincts avant masquage automatique
const MODELS = { shout: Shout, comment: Comment, post: Post };
const OWNER_FIELD = { shout: "user", comment: "user", post: "userId", message: "sender" };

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
      if (targetType === "shout") getIo().emit("shoutDeleted", { shoutId: targetId });
    }
  }

  res.status(201).json({ message: "Merci, notre équipe va examiner ce signalement" });
});

// ---------------- Administration ----------------
exports.listReports = asyncHandler(async (req, res) => {
  const status = ["open", "resolved", "dismissed"].includes(req.query.status) ? req.query.status : "open";
  const reports = await Report.find({ status })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("reporter", "username")
    .populate("targetUser", "username avatar")
    .lean();

  // Aperçu du contenu signalé
  const withPreview = await Promise.all(
    reports.map(async (r) => {
      let preview = null;
      if (r.targetType === "shout") preview = (await Shout.findById(r.targetId).select("content emotion hidden").lean()) || null;
      if (r.targetType === "comment") preview = (await Comment.findById(r.targetId).select("content hidden shout").lean()) || null;
      if (r.targetType === "post") preview = (await Post.findById(r.targetId).select("mediaUrl mediaType caption hidden").lean()) || null;
      if (r.targetType === "message") preview = (await Message.findById(r.targetId).select("text").lean()) || null;
      return { ...r, preview };
    })
  );
  res.json(withPreview);
});

exports.resolveReport = asyncHandler(async (req, res) => {
  const { action } = req.body; // dismiss | hide | restore | delete
  const report = await Report.findById(req.params.id);
  if (!report) throw new HttpError(404, "Signalement introuvable");
  const Model = MODELS[report.targetType];

  if (Model && action === "hide") await Model.updateOne({ _id: report.targetId }, { hidden: true });
  if (Model && action === "restore") await Model.updateOne({ _id: report.targetId }, { hidden: false, reportsCount: 0 });
  if (Model && action === "delete") await Model.deleteOne({ _id: report.targetId });
  if (report.targetType === "message" && action === "delete") await Message.deleteOne({ _id: report.targetId });

  // Une décision s'applique à tous les signalements du même contenu.
  await Report.updateMany(
    { targetType: report.targetType, targetId: report.targetId, status: "open" },
    { status: action === "dismiss" || action === "restore" ? "dismissed" : "resolved", resolution: action }
  );
  res.json({ message: "Signalement traité" });
});
