const mongoose = require("mongoose");

// Aperçu figé du message cité (il reste lisible même si l'original disparaît de l'historique chargé).
const replySchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, ref: "Message", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "", maxlength: 200 },
    audio: { type: Boolean, default: false },
    media: { type: String, enum: ["image", "video", null], default: null },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "video"], required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Texte facultatif quand le message est un vocal ou une photo/vidéo (il sert alors de légende).
    text: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
      validate: { validator: function (v) { return Boolean(v) || Boolean(this.audio) || Boolean(this.media?.url); }, message: "Message vide" },
    },
    audio: { type: String, default: null },
    audioDuration: { type: Number, default: null },
    media: { type: mediaSchema, default: null },
    replyTo: { type: replySchema, default: null },
  },
  { timestamps: true, versionKey: false }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);
