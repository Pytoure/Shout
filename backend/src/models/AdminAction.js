const mongoose = require("mongoose");

// Journal d'audit : chaque décision de l'équipe (modération, rôles, annonces) est tracée.
const adminActionSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true }, // ex. user.suspend, content.hide, report.resolve, announce
    targetType: { type: String, default: null }, // user | shout | comment | post | message | report | all
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    targetLabel: { type: String, default: "" },
    reason: { type: String, trim: true, maxlength: 500, default: "" },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

adminActionSchema.index({ createdAt: -1 });
adminActionSchema.index({ targetId: 1, createdAt: -1 });
adminActionSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model("AdminAction", adminActionSchema);
