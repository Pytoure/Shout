const mongoose = require("mongoose");
const { EMOTIONS } = require("./Shout");

// Check-in d'humeur privé (un par jour, jamais public).
const moodEntrySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    emotion: { type: String, enum: EMOTIONS, required: true },
    note: { type: String, trim: true, maxlength: 280, default: "" },
    day: { type: String, required: true }, // AAAA-MM-JJ dans le fuseau de l'utilisateur
  },
  { timestamps: true, versionKey: false }
);

moodEntrySchema.index({ user: 1, day: -1 }, { unique: true });

module.exports = mongoose.model("MoodEntry", moodEntrySchema);
