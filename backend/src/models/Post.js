const mongoose = require("mongoose");

const EmotionSchema = new mongoose.Schema({
  type: { type: String, trim: true }, // ex : "@joie", "@tristesse", "@colère"
  intensity: { type: Number, min: 0, max: 1, default: 0 }, // entre 0 et 1
}, { _id: false });

const TagSchema = new mongoose.Schema({
  label: { type: String, trim: true },
  relevance: { type: Number, min: 0, max: 1, default: 0 }, // pour IA plus tard
}, { _id: false });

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

    // --- Préparation IA émotionnelle ---
    tags: [TagSchema],       // mots-clés extraits du caption ou détectés plus tard
    emotions: [EmotionSchema], // émotions détectées (par IA ou utilisateur)
  },
  { timestamps: true }
);

module.exports = mongoose.model("Post", PostSchema);
