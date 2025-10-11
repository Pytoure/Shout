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

    // -------------------- FOLLOW --------------------
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // utilisateurs qui suivent ce user
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // utilisateurs que ce user suit
  },
  { timestamps: true }
);

// Hash du mot de passe avant sauvegarde
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Vérification du mot de passe
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
