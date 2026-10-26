const mongoose = require("mongoose");

const confideMessageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, index: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: {
      type: String,
      required: [true, "Le message ne peut pas être vide"],
      trim: true,
      maxlength: [1000, "Le message ne peut pas dépasser 1000 caractères"],
    },
  },
  { timestamps: true }
);

// Confidences éphémères : suppression automatique après 24h.
confideMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model("ConfideMessage", confideMessageSchema);
