const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = mongoose.Schema(
  {
    username: { type: String, required: true },
    emailOrPhone: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    gender: { type: String },
    birthDate: { type: Date },
    avatar: { type: String, default: "/default-avatar.png" },

    // -------------------- CONFIDE / PENDING --------------------
    pendingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    pendingRequestAccepted: { type: Boolean, default: false },
    pendingRequestRefused: { type: Boolean, default: false },
    isOnline: { type: Boolean, default: false },
    isAnonymous: { type: Boolean, default: false }, // pour Confide

    // -------------------- FOLLOW --------------------
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

// -------------------- HASH DU MOT DE PASSE --------------------
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// -------------------- VÉRIFICATION DU MOT DE PASSE --------------------
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// -------------------- MÉTHODES FOLLOW / UNFOLLOW --------------------
userSchema.methods.follow = async function (targetUser) {
  if (!this.following.includes(targetUser._id)) {
    this.following.push(targetUser._id);
    targetUser.followers.push(this._id);
    await this.save();
    await targetUser.save();
    return true;
  }
  return false;
};

userSchema.methods.unfollow = async function (targetUser) {
  if (this.following.includes(targetUser._id)) {
    this.following.pull(targetUser._id);
    targetUser.followers.pull(this._id);
    await this.save();
    await targetUser.save();
    return true;
  }
  return false;
};

module.exports = mongoose.model("User", userSchema);
