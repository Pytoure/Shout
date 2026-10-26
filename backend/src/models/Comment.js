const mongoose = require("mongoose");

// « Écho » : réponse à un shout.
const commentSchema = new mongoose.Schema(
  {
    shout: { type: mongoose.Schema.Types.ObjectId, ref: "Shout", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 500 },
    // Auteur masqué pour les autres lecteurs (réponses aux shouts sensibles).
    anonymous: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

commentSchema.index({ shout: 1, createdAt: 1 });

module.exports = mongoose.model("Comment", commentSchema);
