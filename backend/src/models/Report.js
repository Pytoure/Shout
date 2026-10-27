const mongoose = require("mongoose");

const TARGET_TYPES = ["shout", "comment", "post", "user", "message", "circle", "circle_message", "post_comment"];
const REASONS = ["harassment", "hate", "self_harm", "sexual", "spam", "minor_safety", "other"];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: TARGET_TYPES, required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // Auteur du contenu signalé (pour la modération)
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reason: { type: String, enum: REASONS, required: true },
    details: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["open", "resolved", "dismissed"], default: "open" },
    resolution: { type: String, default: null },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetUser: 1, status: 1 });
reportSchema.index({ targetType: 1, targetId: 1, status: 1 });
reportSchema.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });

module.exports = mongoose.model("Report", reportSchema);
module.exports.TARGET_TYPES = TARGET_TYPES;
module.exports.REASONS = REASONS;
