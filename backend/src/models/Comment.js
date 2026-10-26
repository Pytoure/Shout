const mongoose = require("mongoose");

// « Écho » : réponse à un shout (texte et/ou vocal), avec un niveau de réponses.
const commentSchema = new mongoose.Schema(
  {
    shout: { type: mongoose.Schema.Types.ObjectId, ref: "Shout", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, trim: true, maxlength: 500, default: "" },
    // Écho vocal (60 s max), hébergé sur Cloudinary.
    audio: { type: String, default: null },
    audioDuration: { type: Number, default: null },
    // Réponse à un autre écho (un seul niveau, comme Instagram).
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
    repliesCount: { type: Number, default: 0 },
    // Auteur masqué pour les autres lecteurs (réponses aux shouts sensibles).
    anonymous: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

commentSchema.index({ shout: 1, createdAt: 1 });
commentSchema.index({ parent: 1, createdAt: 1 });

module.exports = mongoose.model("Comment", commentSchema);
