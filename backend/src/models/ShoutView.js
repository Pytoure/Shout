const mongoose = require("mongoose");

// Shouts vus par une personne et temps passé dessus (fil ou page du shout) :
// nourrit le classement « Pour toi » et la portée affichée à l'auteur.
const shoutViewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    shout: { type: mongoose.Schema.Types.ObjectId, ref: "Shout", required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    emotion: { type: String },
    anonymous: { type: Boolean, default: false },
    impressions: { type: Number, default: 0 },
    dwellMs: { type: Number, default: 0 },
    opened: { type: Boolean, default: false }, // page du shout ouverte
  },
  { timestamps: true, versionKey: false }
);

shoutViewSchema.index({ user: 1, shout: 1 }, { unique: true });
shoutViewSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model("ShoutView", shoutViewSchema);
