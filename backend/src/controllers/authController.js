const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { asyncHandler, HttpError } = require("../utils/http");
const { safeZone } = require("../services/time");
const { admin, isFirebaseEnabled } = require("../config/firebase");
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

  await openSession(user, res, 201);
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

  await openSession(user, res);
});

// Contrôles communs à toute connexion : compte suspendu, admins de secours (ADMIN_EMAILS).
async function openSession(user, res, status = 200) {
  const block = accountBlock(user);
  if (block) {
    return res.status(403).json({ message: blockMessage(block), code: "account_blocked", status: block.status, until: block.until, reason: block.reason });
  }
  if (user.role !== "admin" && bootstrapAdmins().includes((user.emailOrPhone || "").toLowerCase())) {
    await User.updateOne({ _id: user._id }, { $set: { role: "admin" } });
    user.role = "admin";
  }
  return res.status(status).json(sessionPayload(user));
}

// -------------------- CONNEXION AVEC GOOGLE --------------------
// Le client se connecte avec Google via Firebase Authentication et envoie son jeton d'identité ;
// on le vérifie ici, puis on ouvre une session Shout classique.
exports.googleAuth = asyncHandler(async (req, res) => {
  const { idToken, username, birthDate, gender, language, timezone } = req.body;
  if (!isFirebaseEnabled()) throw new HttpError(503, "La connexion avec Google n'est pas encore disponible");
  if (typeof idToken !== "string" || !idToken) throw new HttpError(400, "Connexion Google invalide, réessaie");

  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(idToken);
  } catch {
    throw new HttpError(401, "Connexion Google invalide, réessaie");
  }
  if (decoded.firebase?.sign_in_provider !== "google.com") throw new HttpError(401, "Connexion Google invalide, réessaie");
  const email = (decoded.email || "").toLowerCase();
  if (!email || !decoded.email_verified) throw new HttpError(400, "Ton compte Google n'a pas d'adresse e-mail vérifiée");

  // Compte existant : déjà lié à Google, ou même e-mail (vérifié par Google) → on le lie.
  let user =
    (await User.findOne({ googleId: decoded.uid })) ||
    (await User.findOne({ emailOrPhone: email })) ||
    (await User.findOne({ emailOrPhone: { $regex: `^${escapeRegex(email)}$`, $options: "i" } }));
  if (user) {
    await User.updateOne({ _id: user._id }, { $set: { googleId: decoded.uid } });
    return openSession(user, res);
  }

  // Nouveau compte : il nous faut la date de naissance (protection des mineurs) avant de le créer.
  if (!birthDate) {
    return res.json({
      needsProfile: true,
      profile: { username: suggestUsername(decoded.name, email), email, avatar: decoded.picture || "" },
    });
  }
  const age = (Date.now() - new Date(birthDate).getTime()) / (365.25 * 24 * 3600 * 1000);
  if (isNaN(age) || age < 13) throw new HttpError(400, "Tu dois avoir au moins 13 ans pour rejoindre Shout");
  const name = String(username || "").trim();
  if (name.length < 2 || name.length > 30) throw new HttpError(400, "Ton nom doit faire entre 2 et 30 caractères");

  user = await User.create({
    username: name,
    emailOrPhone: email,
    googleId: decoded.uid,
    // Mot de passe aléatoire jamais communiqué : la connexion se fait avec Google.
    password: crypto.randomBytes(32).toString("hex"),
    avatar: decoded.picture || "",
    birthDate,
    gender: User.GENDERS.includes(gender) ? gender : "autre",
    language: User.LANGUAGES.includes(language) ? language : "fr",
    timezone: safeZone(timezone || "UTC"),
  });
  return openSession(user, res, 201);
});

function suggestUsername(displayName, email) {
  const base = (displayName || email.split("@")[0] || "").replace(/\s+/g, " ").trim().slice(0, 30);
  return base.length >= 2 ? base : "";
}

// -------------------- DÉCONNEXION --------------------
exports.logoutUser = asyncHandler(async (req, res) => {
  const { fcmToken } = req.body || {};
  if (fcmToken) await User.updateOne({ _id: req.user.id }, { $pull: { fcmTokens: fcmToken } });
  res.json({ message: "Déconnexion réussie" });
});
