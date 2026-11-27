const mongoose = require("mongoose");

const EMOTIONS = [
  "amour", "coeur_brise", "joie", "tristesse", "depression", "colere", "jalousie",
  "stress", "nostalgie", "solitude", "surprise", "humour", "peur", "degout", "autre",
  // Vibes nuancées : quand on ne se sent ni bien ni mal, ou les deux à la fois.
  "calme", "neutre", "mitige", "flou", "fatigue",
];
const CATEGORIES = ["confession", "campus life", "humour", "quotidien", "amitié"];
const REACTIONS = ["like", "empathie", "compassion", "soutien"];

const userRefs = [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }];

const shoutSchema = new mongoose.Schema(
  {
    // Contenu HTML produit par l'éditeur (assaini côté client à l'affichage)
    content: { type: String, trim: true, default: "", maxlength: 10000 },
    audio: { type: String, default: null },
    emotion: { type: String, enum: EMOTIONS, default: "autre" },
    category: { type: String, enum: CATEGORIES, default: "confession" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Anonyme : l'auteur n'est montré qu'à lui-même (l'équipe de modération le voit toujours).
    anonymous: { type: Boolean, default: false },
    commentsCount: { type: Number, default: 0 },
    // Portée : personnes distinctes l'ayant vu, et temps de lecture cumulé.
    views: { type: Number, default: 0 },
    dwellSum: { type: Number, default: 0 },
    commentsDisabled: { type: Boolean, default: false },
    // Modération : masqué automatiquement après plusieurs signalements, ou par un admin.
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
    reactions: {
      like: userRefs,
      empathie: userRefs,
      compassion: userRefs,
      soutien: userRefs,
    },
  },
  { timestamps: true, versionKey: false }
);

shoutSchema.index({ createdAt: -1 });
shoutSchema.index({ user: 1, createdAt: -1 });
shoutSchema.index({ emotion: 1, createdAt: -1 });

module.exports = mongoose.model("Shout", shoutSchema);
module.exports.EMOTIONS = EMOTIONS;
module.exports.CATEGORIES = CATEGORIES;
module.exports.REACTIONS = REACTIONS;
