const mongoose = require("mongoose");

const circleMessageSchema = new mongoose.Schema(
  {
    circle: { type: mongoose.Schema.Types.ObjectId, ref: "Circle", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, trim: true, maxlength: 1000, default: "" },
    audio: { type: String, default: null },
    audioDuration: { type: Number, default: null },
    hidden: { type: Boolean, default: false },
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

circleMessageSchema.index({ circle: 1, createdAt: -1 });

module.exports = mongoose.model("CircleMessage", circleMessageSchema);
