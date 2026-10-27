const mongoose = require("mongoose");

const REACTIONS = ["like", "empathie", "compassion", "soutien"];

const TagSchema = new mongoose.Schema(
  { label: { type: String, trim: true }, relevance: { type: Number, min: 0, max: 1, default: 1 } },
  { _id: false }
);

const EmotionSchema = new mongoose.Schema(
  { type: { type: String, trim: true }, intensity: { type: Number, min: 0, max: 1, default: 0.5 } },
  { _id: false }
);

const ReactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: REACTIONS, required: true },
  },
  { _id: false }
);

// Un élément d'une publication à plusieurs médias (carrousel).
const MediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "video"], required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
  },
  { _id: false }
);

const PostSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    caption: { type: String, trim: true, maxlength: 2200, default: "" },
    mediaUrl: { type: String, required: true },
    mediaType: { type: String, enum: ["image", "video"], required: true },
    // Tous les médias, dans l'ordre (carrousel) ; mediaUrl/mediaType/width… décrivent la couverture (le 1er).
    media: { type: [MediaSchema], default: undefined },
    // Dimensions d'origine : la grille « Explorer » réserve la bonne hauteur avant chargement.
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
    commentsCount: { type: Number, default: 0 },
    // Statistiques de visionnage (classement « Pour toi »)
    plays: { type: Number, default: 0 },
    completions: { type: Number, default: 0 },
    watchRatioSum: { type: Number, default: 0 },
    tags: [TagSchema],
    emotions: [EmotionSchema],
    reactions: { type: [ReactionSchema], default: [] },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

PostSchema.index({ createdAt: -1 });
PostSchema.index({ userId: 1, createdAt: -1 });
PostSchema.index({ "reactions.userId": 1 });

PostSchema.methods.countReactions = function () {
  const counts = Object.fromEntries(REACTIONS.map((r) => [r, 0]));
  this.reactions.forEach((r) => {
    if (counts[r.type] !== undefined) counts[r.type] += 1;
  });
  return counts;
};

module.exports = mongoose.model("Post", PostSchema);
module.exports.REACTIONS = REACTIONS;
