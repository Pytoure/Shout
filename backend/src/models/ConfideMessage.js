// backend/models/ConfideMessage.js
const mongoose = require("mongoose");

const confideMessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le senderId est requis"],
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le receiverId est requis"],
    },
    text: {
      type: String,
      required: [true, "Le message ne peut pas être vide"],
      trim: true,
      minlength: [1, "Le message doit contenir au moins 1 caractère"],
      maxlength: [1000, "Le message ne peut pas dépasser 1000 caractères"],
    },
    anonymityRequested: {
      type: Boolean,
      default: false,
    },
    anonymityRevealed: {
      type: Boolean,
      default: false,
    },
    roomId: {
      type: String,
      required: false, // utile pour distinguer les sessions temporaires (Socket)
    },
  },
  {
    timestamps: true,
  }
);

// 🕒 TTL index — suppression automatique après 24h
confideMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

// 🔁 Population automatique des utilisateurs liés
confideMessageSchema.pre(/^find/, function (next) {
  this.populate("senderId", "username avatar")
      .populate("receiverId", "username avatar");
  next();
});

// ✅ Statique pratique pour récupérer l’historique entre deux utilisateurs
confideMessageSchema.statics.getConversation = async function (userA, userB) {
  return this.find({
    $or: [
      { senderId: userA, receiverId: userB },
      { senderId: userB, receiverId: userA },
    ],
  }).sort({ createdAt: 1 });
};

module.exports = mongoose.model("ConfideMessage", confideMessageSchema);
