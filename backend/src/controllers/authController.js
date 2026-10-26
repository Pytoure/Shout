const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { asyncHandler, HttpError } = require("../utils/http");
const { safeZone } = require("../services/time");
const { accountBlock, blockMessage, bootstrapAdmins } = require("../services/accountStatus");

const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sessionPayload = (user) => ({
  user: { ...user.toPublic(user._id.toString()), emailOrPhone: user.emailOrPhone, role: user.role },
  token: generateToken(user._id),
});

// -------------------- INSCRIPTION --------------------
exports.registerUser = asyncHandler(async (req, res) => {
  const { username, emailOrPhone, birthDate, gender, password, language, timezone } = req.body;

  if (!username?.trim() || !emailOrPhone?.trim() || !password) {
    throw new HttpError(400, "Nom d'utilisateur, identifiant et mot de passe sont requis");
  }
  if (password.length < 6) throw new HttpError(400, "Le mot de passe doit contenir au moins 6 caractères");

  if (birthDate) {
    const age = (Date.now() - new Date(birthDate).getTime()) / (365.25 * 24 * 3600 * 1000);
    if (isNaN(age) || age < 13) throw new HttpError(400, "Tu dois avoir au moins 13 ans pour rejoindre Shout");
  }

  const identifier = emailOrPhone.trim().toLowerCase();
  if (await User.exists({ emailOrPhone: identifier })) {
    throw new HttpError(409, "Un compte existe déjà avec cet identifiant");
  }

  const user = await User.create({
    username: username.trim(),
    emailOrPhone: identifier,
    birthDate: birthDate || undefined,
    gender: User.GENDERS.includes(gender) ? gender : "autre",
    password,
    language: User.LANGUAGES.includes(language) ? language : "fr",
    timezone: safeZone(timezone || "UTC"),
  });

  res.status(201).json(sessionPayload(user));
});

// -------------------- CONNEXION --------------------
exports.loginUser = asyncHandler(async (req, res) => {
  const { emailOrPhone, password } = req.body;
  if (!emailOrPhone?.trim() || !password) throw new HttpError(400, "Identifiant et mot de passe requis");

  const raw = emailOrPhone.trim();
  // Les anciens comptes ont pu être créés avec des majuscules : repli insensible à la casse.
  const user =
    (await User.findOne({ emailOrPhone: raw.toLowerCase() }).select("+password")) ||
    (await User.findOne({ emailOrPhone: { $regex: `^${escapeRegex(raw)}$`, $options: "i" } }).select(
      "+password"
    ));

  // Message volontairement identique pour ne pas révéler l'existence d'un compte.
  if (!user || !(await user.matchPassword(password))) {
    throw new HttpError(401, "Identifiant ou mot de passe incorrect");
  }

  const block = accountBlock(user);
  if (block) {
    return res.status(403).json({ message: blockMessage(block), code: "account_blocked", status: block.status, until: block.until, reason: block.reason });
  }

  // Premier accès à la console : les identifiants listés dans ADMIN_EMAILS deviennent admin.
  if (user.role !== "admin" && bootstrapAdmins().includes((user.emailOrPhone || "").toLowerCase())) {
    await User.updateOne({ _id: user._id }, { $set: { role: "admin" } });
    user.role = "admin";
  }

  res.json(sessionPayload(user));
});

// -------------------- DÉCONNEXION --------------------
exports.logoutUser = asyncHandler(async (req, res) => {
  const { fcmToken } = req.body || {};
  if (fcmToken) await User.updateOne({ _id: req.user.id }, { $pull: { fcmTokens: fcmToken } });
  res.json({ message: "Déconnexion réussie" });
});
