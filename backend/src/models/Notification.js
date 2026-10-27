const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    type: {
      type: String,
      enum: ["pair_request", "pair_accepted", "message", "reaction", "comment", "reply", "follow", "checkin", "system", "milestone"],
      required: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, default: null },
    // Données pour afficher le texte dans la langue de l'utilisateur (côté client).
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Regroupement (« Awa et 3 autres ont réagi… »)
    groupKey: { type: String, default: null },
    actors: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    count: { type: Number, default: 1 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, groupKey: 1, isRead: 1 });
// Les notifications sont purgées automatiquement au bout de 60 jours.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 3600 });

module.exports = mongoose.model("Notification", notificationSchema);
