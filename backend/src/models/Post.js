const mongoose = require("mongoose");

// --- Schéma pour émotions ---
const EmotionSchema = new mongoose.Schema({
  type: { type: String, trim: true }, // ex : "@joie", "@tristesse", "@colère"
  intensity: { type: Number, min: 0, max: 1, default: 0 }, // intensité entre 0 et 1
}, { _id: false });

// --- Schéma pour tags ---
const TagSchema = new mongoose.Schema({
  label: { type: String, trim: true }, // mot-clé
  relevance: { type: Number, min: 0, max: 1, default: 0 }, // pertinence (IA future)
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
    caption: { 
      type: String, 
      default: "" 
    },
    mediaUrl: { 
      type: String, 
      required: true 
    },
    mediaType: { 
      type: String, 
      enum: ["image", "video"], 
      required: true 
    },
    tags: [TagSchema],       // mots-clés
    emotions: [EmotionSchema], // émotions détectées ou ajoutées
    reactions: [ReactionSchema], // réactions des utilisateurs
  },
  { timestamps: true }
);

// --- Méthode pratique pour compter les réactions par type ---
PostSchema.methods.countReactions = function () {
  const counts = { like: 0, empathie: 0, compassion: 0, soutien: 0 };
  this.reactions.forEach(r => {
    if (counts[r.type] !== undefined) counts[r.type]++;
  });
  return counts;
};

module.exports = mongoose.model("Post", PostSchema);
