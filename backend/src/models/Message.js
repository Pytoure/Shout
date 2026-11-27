const mongoose = require("mongoose");

// Aperçu figé du message cité (il reste lisible même si l'original disparaît de l'historique chargé).
const replySchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, ref: "Message", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "", maxlength: 200 },
    audio: { type: Boolean, default: false },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Texte facultatif quand le message est un vocal.
    text: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
      validate: { validator: function (v) { return Boolean(v) || Boolean(this.audio); }, message: "Message vide" },
    },
    audio: { type: String, default: null },
    audioDuration: { type: Number, default: null },
    replyTo: { type: replySchema, default: null },
  },
  { timestamps: true, versionKey: false }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);
