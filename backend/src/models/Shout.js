const mongoose = require("mongoose");

const shoutSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      trim: true,
      default: "", // Plus required, peut être vide si audio seul
    },
    media: {
      type: String,
      default: null,
    },
    audio: {
      type: String,
      default: null, // URL ou chemin du fichier audio
    },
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
    category: {
      type: String,
      enum: ["confession", "campus life", "humour", "quotidien", "amitié"],
      default: "confession",
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reactions: {
      empathie: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      compassion: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      soutien: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      like: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Shout", shoutSchema);
