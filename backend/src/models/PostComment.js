const mongoose = require("mongoose");

// Commentaire d'une photo ou d'une vidéo (les réponses aux shouts restent des « échos »).
const postCommentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 500 },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

postCommentSchema.index({ post: 1, createdAt: -1 });

module.exports = mongoose.model("PostComment", postCommentSchema);
