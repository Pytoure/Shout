const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const GENDERS = ["homme", "femme", "autre"];
const LANGUAGES = ["fr", "en"];
const ROLES = ["user", "moderator", "admin"];
const STATUSES = ["active", "suspended", "banned"];

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, minlength: 2, maxlength: 30 },
    emailOrPhone: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, minlength: 6, select: false },
    gender: { type: String, enum: GENDERS, default: "autre" },
    birthDate: { type: Date },
    avatar: { type: String, default: "" },
    bio: { type: String, trim: true, maxlength: 160, default: "" },

    // Compte Google lié (identifiant Firebase), pour « Continuer avec Google ».
    googleId: { type: String, default: undefined, index: { unique: true, sparse: true }, select: false },

    // Jetons FCM des appareils de l'utilisateur (notifications push)
    fcmTokens: { type: [String], default: [], select: false },

    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    role: { type: String, enum: ROLES, default: "user" },
    // Modération du compte : suspension temporaire (suspendedUntil) ou bannissement définitif.
    status: { type: String, enum: STATUSES, default: "active" },
    suspendedUntil: { type: Date, default: null },
    suspendReason: { type: String, trim: true, maxlength: 300, default: "" },
    // Dernière activité (mise à jour au plus toutes les 5 min) : utilisateurs actifs jour/semaine/mois.
    lastActiveAt: { type: Date, default: null, index: true },
    language: { type: String, enum: LANGUAGES, default: "fr" },
    timezone: { type: String, default: "UTC" },
    // Qui peut m'écrire en privé : tout le monde (via demandes), les personnes que je suis, personne.
    dmPolicy: { type: String, enum: ["everyone", "following", "none"], default: "everyone" },
    // Confidentialité de la messagerie, réciproque comme sur WhatsApp : qui masque ses confirmations
    // de lecture (ou sa présence) ne voit pas non plus celles des autres.
    privacy: {
      readReceipts: { type: Boolean, default: true },
      showPresence: { type: Boolean, default: true },
    },
    // Dernière fois que l'app était ouverte au premier plan (« vu·e à … »).
    lastSeenAt: { type: Date, default: null },

    notificationPrefs: {
      reactions: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
      follows: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      checkin: { type: Boolean, default: false },
      checkinTime: { type: String, default: "20:00" },
      quietStart: { type: String, default: "22:00" },
      quietEnd: { type: String, default: "08:00" },
    },
    lastCheckinPromptDay: { type: String, default: null },
    // Centres d'intérêt choisis au démarrage : le fil est pertinent dès la première minute.
    interests: {
      emotions: { type: [String], default: [] },
      topics: { type: [String], default: [] },
      setAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    this.password = await bcrypt.hash(this.password, 10);
    next();
  } catch (err) {
    next(err);
  }
});

userSchema.index({ createdAt: -1 });
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });

userSchema.methods.matchPassword = function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.virtual("isMinor").get(function () {
  if (!this.birthDate) return false;
  return Date.now() - new Date(this.birthDate).getTime() < 18 * 365.25 * 24 * 3600 * 1000;
});

// Représentation publique d'un utilisateur (jamais de secret).
userSchema.methods.toPublic = function (viewerId) {
  const followers = this.followers || [];
  // Valeurs distinctes : un doublon éventuel ne gonfle jamais un compteur.
  const distinct = (list) => new Set(list.map((f) => String(f._id || f))).size;
  return {
    _id: this._id,
    id: this._id,
    username: this.username,
    avatar: this.avatar,
    bio: this.bio,
    gender: this.gender,
    createdAt: this.createdAt,
    followersCount: distinct(followers),
    followingCount: distinct(this.following || []),
    isFollowing: viewerId ? followers.some((f) => (f._id || f).toString() === viewerId) : false,
  };
};

module.exports = mongoose.model("User", userSchema);
module.exports.GENDERS = GENDERS;
module.exports.LANGUAGES = LANGUAGES;
module.exports.ROLES = ROLES;
module.exports.STATUSES = STATUSES;
