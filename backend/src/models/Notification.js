const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: [true, "L'utilisateur destinataire est requis"] 
    },
    senderId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      default: null // peut être null si notification système
    },
    type: {
      type: String,
      enum: ["pair_request", "pair_accepted", "message", "reaction", "system"],
      required: [true, "Le type de notification est requis"],
    },
    content: { 
      type: String, 
      required: [true, "Le contenu de la notification est requis"], 
      trim: true,
      maxlength: [500, "Le contenu ne peut pas dépasser 500 caractères"]
    },
    isRead: { 
      type: Boolean, 
      default: false 
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // conserve uniquement createdAt
  }
);

// 🔹 Index pour optimiser la récupération par utilisateur
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
