const User = require("../models/User");
const { uploadBuffer } = require("../config/cloudinary");
const { notify } = require("../utils/notify");
const { getHiddenUserIds } = require("../services/blocks");
const { safeZone } = require("../services/time");
const { privacyOf } = require("../services/directMessages");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

// --- Mon profil ---
const settingsOf = (user) => ({
  language: user.language,
  timezone: user.timezone,
  dmPolicy: user.dmPolicy,
  notificationPrefs: user.notificationPrefs,
  privacy: privacyOf(user),
});

exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  res.json({
    ...user.toPublic(req.user.id),
    emailOrPhone: user.emailOrPhone,
    birthDate: user.birthDate,
    role: user.role,
    isMinor: user.isMinor,
    settings: settingsOf(user),
    interests: { emotions: user.interests?.emotions || [], topics: user.interests?.topics || [], set: Boolean(user.interests?.setAt) },
  });
});

// --- Réglages : langue, fuseau, messages privés, notifications ---
exports.updateSettings = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  const { language, timezone, dmPolicy, notificationPrefs, privacy } = req.body;

  if (language && User.LANGUAGES.includes(language)) user.language = language;
  if (timezone) user.timezone = safeZone(timezone);
  if (["everyone", "following", "none"].includes(dmPolicy)) user.dmPolicy = dmPolicy;
  if (notificationPrefs && typeof notificationPrefs === "object") {
    const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    ["reactions", "comments", "follows", "messages", "checkin"].forEach((k) => {
      if (typeof notificationPrefs[k] === "boolean") user.notificationPrefs[k] = notificationPrefs[k];
    });
    ["checkinTime", "quietStart", "quietEnd"].forEach((k) => {
      if (time.test(notificationPrefs[k] || "")) user.notificationPrefs[k] = notificationPrefs[k];
    });
  }
  if (privacy && typeof privacy === "object") {
    ["readReceipts", "showPresence"].forEach((k) => {
      if (typeof privacy[k] === "boolean") user.set(`privacy.${k}`, privacy[k]);
    });
  }
  await user.save();
  if (typeof privacy?.showPresence === "boolean") require("../socket").setPresencePrivacy(user._id, privacy.showPresence);
  res.json({ settings: settingsOf(user) });
});

// --- Bloquer / débloquer ---
exports.toggleBlock = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  const meId = req.user.id;
  if (!isValidId(targetId) || targetId === meId) throw new HttpError(400, "Action impossible");
  if (!(await User.exists({ _id: targetId }))) throw new HttpError(404, "Utilisateur introuvable");

  const me = await User.findById(meId).select("blocked");
  const isBlocked = me.blocked.some((b) => b.toString() === targetId);
  if (isBlocked) {
    await User.updateOne({ _id: meId }, { $pull: { blocked: targetId } });
  } else {
    // Bloquer coupe aussi les abonnements dans les deux sens.
    await Promise.all([
      User.updateOne({ _id: meId }, { $addToSet: { blocked: targetId }, $pull: { following: targetId, followers: targetId } }),
      User.updateOne({ _id: targetId }, { $pull: { following: meId, followers: meId } }),
    ]);
  }
  const [them, mine] = await Promise.all([User.findById(targetId).select("followers").lean(), User.findById(meId).select("following").lean()]);
  res.json({ blocked: !isBlocked, followersCount: them.followers.length, followingCount: mine.following.length });
});

exports.listBlocked = asyncHandler(async (req, res) => {
  const me = await User.findById(req.user.id).select("blocked").populate("blocked", "username avatar");
  res.json(me?.blocked || []);
});

// --- Profil public ---
exports.getUser = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  if (req.user) {
    const me = await User.findById(req.user.id).select("blocked").lean();
    const iBlocked = (me?.blocked || []).some((b) => b.toString() === req.params.id);
    const blockedMe = (user.blocked || []).some((b) => b.toString() === req.user.id);
    if (blockedMe) throw new HttpError(404, "Utilisateur introuvable");
    return res.json({ ...user.toPublic(req.user.id), isBlocked: iBlocked, dmPolicy: user.dmPolicy });
  }
  res.json(user.toPublic());
});

// --- Recherche par nom ---
exports.searchUsers = asyncHandler(async (req, res) => {
  const q = (req.query.q || "").trim();
  if (q.length < 2) return res.json([]);
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hidden = await getHiddenUserIds(req.user?.id);
  const users = await User.find({ username: { $regex: safe, $options: "i" }, _id: { $nin: [...hidden] } }).limit(20);
  res.json(users.map((u) => u.toPublic(req.user?.id)));
});

// --- Mise à jour profil + avatar ---
exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");

  const { username, bio, gender, birthDate, avatarUrl } = req.body;
  if (username !== undefined) {
    if (username.trim().length < 2) throw new HttpError(400, "Le nom doit contenir au moins 2 caractères");
    user.username = username.trim().slice(0, 30);
  }
  if (bio !== undefined) user.bio = bio.trim().slice(0, 160);
  if (gender && User.GENDERS.includes(gender)) user.gender = gender;
  if (birthDate) user.birthDate = birthDate;

  if (req.file) {
    const result = await uploadBuffer(req.file.buffer, {
      folder: "avatars",
      resource_type: "image",
      transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
    });
    user.avatar = result.secure_url;
  } else if (avatarUrl !== undefined) {
    if (avatarUrl && !/^https:\/\//.test(avatarUrl)) throw new HttpError(400, "URL d'avatar invalide");
    user.avatar = avatarUrl;
  }

  await user.save();
  res.json({ message: "Profil mis à jour", user: user.toPublic(req.user.id) });
});

// --- Suivre / ne plus suivre ---
exports.toggleFollow = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  const meId = req.user.id;
  if (!isValidId(targetId)) throw new HttpError(404, "Utilisateur introuvable");
  if (targetId === meId) throw new HttpError(400, "Impossible de se suivre soi-même");

  const target = await User.findById(targetId).select("followers blocked").lean();
  if (!target) throw new HttpError(404, "Utilisateur introuvable");
  const me = await User.findById(meId).select("following blocked").lean();
  const blocked = (target.blocked || []).some((b) => b.toString() === meId) || (me?.blocked || []).some((b) => b.toString() === targetId);
  if (blocked) throw new HttpError(403, "Action non autorisée");

  // Le lien existe s'il est enregistré d'un côté ou de l'autre : un désabonnement nettoie les deux.
  const alreadyFollowing =
    (target.followers || []).some((f) => f.toString() === meId) || (me?.following || []).some((f) => f.toString() === targetId);
  const op = alreadyFollowing ? "$pull" : "$addToSet";

  await Promise.all([
    User.updateOne({ _id: meId }, { [op]: { following: targetId } }),
    User.updateOne({ _id: targetId }, { [op]: { followers: meId } }),
  ]);

  if (!alreadyFollowing) {
    notify({ userId: targetId, sender: req.user, type: "follow", link: `/u/${meId}`, groupKey: "follow" });
  }

  // Compteurs relus après écriture : ceux du profil visité et les miens (onglet « abonnements »).
  const [them, mine] = await Promise.all([User.findById(targetId).select("followers").lean(), User.findById(meId).select("following").lean()]);
  res.json({ following: !alreadyFollowing, followersCount: them.followers.length, followingCount: mine.following.length });
});

// --- Notification push de test (pour vérifier la configuration d'un appareil) ---
exports.testPush = asyncHandler(async (req, res) => {
  const { isPushEnabled } = require("../config/firebase");
  const { sendPushToUser } = require("../services/push");
  if (!isPushEnabled()) throw new HttpError(503, "Les notifications push ne sont pas configurées sur le serveur");
  const user = await User.findById(req.user.id).select("+fcmTokens notificationPrefs timezone language");
  if (!user.fcmTokens?.length) throw new HttpError(400, "Aucun appareil enregistré pour les notifications");
  const body = user.language === "en" ? "Notifications are working on this device 🎉" : "Les notifications fonctionnent sur cet appareil 🎉";
  const result = await sendPushToUser(user, { body, link: "/settings", tag: "test", bypassQuiet: true, bypassCap: true });
  res.json({ sent: result.sent });
});

// --- Enregistrement d'un jeton FCM ---
exports.registerFcmToken = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token || typeof token !== "string") throw new HttpError(400, "Jeton manquant");
  // 10 appareils max par compte : on garde les plus récents.
  await User.updateOne({ _id: req.user.id }, { $pull: { fcmTokens: token } });
  await User.updateOne({ _id: req.user.id }, { $push: { fcmTokens: { $each: [token], $slice: -10 } } });
  res.json({ ok: true });
});
