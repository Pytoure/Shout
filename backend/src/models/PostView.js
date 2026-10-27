const mongoose = require("mongoose");

// Ce qu'une personne a regardé, et combien de temps : la base du fil « Pour toi » personnalisé.
const postViewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    plays: { type: Number, default: 0 },
    watchMs: { type: Number, default: 0 },
    ratio: { type: Number, default: 0 }, // part maximale regardée (0 à 1)
    completed: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

postViewSchema.index({ user: 1, post: 1 }, { unique: true });
postViewSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model("PostView", postViewSchema);
