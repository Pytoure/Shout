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
  type: { 
    type: String, 
    enum: ["like", "empathie", "compassion", "soutien"], 
    required: true 
  },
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
    reactions: {
      type: [ReactionSchema],
      validate: {
        validator: function (reactions) {
          // Vérifie qu’un même user n’a pas deux réactions différentes
          const userIds = reactions.map(r => r.userId.toString());
          return userIds.length === new Set(userIds).size;
        },
        message: "Un utilisateur ne peut avoir qu'une seule réaction par post."
      }
    }
  },
  { timestamps: true }
);

// --- Ajouter / mettre à jour / supprimer une réaction ---
PostSchema.methods.addOrUpdateReaction = async function (userId, type) {
  const existingIndex = this.reactions.findIndex(
    r => r.userId.toString() === userId.toString()
  );

  if (existingIndex !== -1) {
    if (this.reactions[existingIndex].type === type) {
      // Si même réaction recliquée → suppression
      this.reactions.splice(existingIndex, 1);
    } else {
      // Sinon on met à jour le type
      this.reactions[existingIndex].type = type;
    }
  } else {
    // Nouvelle réaction
    this.reactions.push({ userId, type });
  }

  await this.save();
  return this;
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
