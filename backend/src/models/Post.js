const mongoose = require("mongoose");

// --- Schéma pour émotions ---
const EmotionSchema = new mongoose.Schema({
  type: { type: String, trim: true },
  intensity: { type: Number, min: 0, max: 1, default: 0 },
}, { _id: false });

// --- Schéma pour tags ---
const TagSchema = new mongoose.Schema({
  label: { type: String, trim: true },
  relevance: { type: Number, min: 0, max: 1, default: 0 },
}, { _id: false });

// --- Schéma pour réactions ---
const ReactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: ["like", "empathie", "compassion", "soutien"], required: true },
}, { _id: false });

// --- Schéma principal Post ---
const PostSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    caption: { type: String, default: "" },
    mediaUrl: { type: String, required: true },
    mediaType: { type: String, enum: ["image", "video"], required: true },
    tags: [TagSchema],
    emotions: [EmotionSchema],
    reactions: [ReactionSchema],
  },
  { timestamps: true }
);

// --- Ajouter / mettre à jour / supprimer une réaction ---
PostSchema.methods.addOrUpdateReaction = function(userId, type) {
  const existingIndex = this.reactions.findIndex(r => r.userId.toString() === userId.toString());

  if (existingIndex !== -1) {
    if (this.reactions[existingIndex].type === type) {
      // Si même réaction recliquée → supprime
      this.reactions.splice(existingIndex, 1);
    } else {
      // Sinon update le type
      this.reactions[existingIndex].type = type;
    }
  } else {
    // Nouvelle réaction
    this.reactions.push({ userId, type });
  }

  return this.save();
};

// --- Compter les réactions par type ---
PostSchema.methods.countReactions = function () {
  const counts = { like: 0, empathie: 0, compassion: 0, soutien: 0 };
  this.reactions.forEach(r => {
    if (counts[r.type] !== undefined) counts[r.type]++;
  });
  return counts;
};

module.exports = mongoose.model("Post", PostSchema);
