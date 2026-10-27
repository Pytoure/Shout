const mongoose = require("mongoose");

// « Pas intéressé » : le contenu disparaît et le fil en montre moins de ce genre.
const feedFeedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["shout", "post"], required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null pour un shout anonyme
    emotion: { type: String, default: null },
    tags: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false }
);

feedFeedbackSchema.index({ user: 1, kind: 1, target: 1 }, { unique: true });
feedFeedbackSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("FeedFeedback", feedFeedbackSchema);
