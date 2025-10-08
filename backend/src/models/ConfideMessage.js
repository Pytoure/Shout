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
  },
  {
    timestamps: true, // createdAt et updatedAt automatiques
  }
);

// TTL index pour supprimer automatiquement les messages après 24 heures
confideMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

// Middleware pour peupler automatiquement sender et receiver
confideMessageSchema.pre(/^find/, function (next) {
  this.populate("senderId", "username avatar")
      .populate("receiverId", "username avatar");
  next();
});

module.exports = mongoose.model("ConfideMessage", confideMessageSchema);
