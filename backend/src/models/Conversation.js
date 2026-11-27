const mongoose = require("mongoose");

// Messagerie directe entre deux personnes.
const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    // "request" : en attente d'acceptation par le destinataire (comme les demandes Instagram)
    status: { type: String, enum: ["active", "request"], default: "active" },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    origin: { type: String, enum: ["direct", "confide"], default: "direct" },
    lastMessage: {
      text: { type: String, default: "" },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      at: { type: Date, default: null },
      audio: { type: Boolean, default: false },
      media: { type: String, enum: ["image", "video", null], default: null },
    },
    unread: { type: Map, of: Number, default: {} },
    // Conversation masquée de la boîte de réception (jusqu'au prochain message)
    hiddenFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, updatedAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
