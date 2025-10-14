const mongoose = require("mongoose");

const shoutSchema = new mongoose.Schema(
  {
    // 🗣️ Contenu textuel du shout (optionnel)
    content: {
      type: String,
      trim: true,
      default: "", // Peut être vide si le shout contient seulement de l’audio
    },

    // 🖼️ Média visuel (image, vidéo, etc.) — optionnel
    media: {
      type: String,
      default: null,
    },

    // 🎙️ Fichier audio associé (stocké localement ou sur le cloud)
    audio: {
      type: String,
      default: null, // URL ou chemin du fichier
    },

    // 💫 Émotion exprimée dans le shout
    emotion: {
      type: String,
      enum: [
        "amour",
        "coeur_brise",
        "joie",
        "tristesse",
        "depression",
        "colere",
        "jalousie",
        "stress",
        "nostalgie",
        "solitude",
        "surprise",
        "humour",
        "peur",
        "degout",
        "autre",
      ],
      default: "amour",
    },

    // 🏷️ Catégorie du shout
    category: {
      type: String,
      enum: ["confession", "campus life", "humour", "quotidien", "amitié"],
      default: "confession",
    },

    // 👤 Auteur du shout
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // 💬 Réactions au shout (plusieurs types d’émotions)
    reactions: {
      empathie: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      compassion: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      soutien: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      like: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    },
  },
  {
    timestamps: true,
    versionKey: false, // Supprime le champ __v
  }
);

// 🔎 Index pour optimiser les recherches par utilisateur ou émotion
shoutSchema.index({ user: 1, emotion: 1, createdAt: -1 });

module.exports = mongoose.model("Shout", shoutSchema);
