const User = require("../models/User");
const { uploadBuffer } = require("../config/cloudinary");
const { notify } = require("../utils/notify");
const { asyncHandler, HttpError, isValidId } = require("../utils/http");

// --- Mon profil ---
exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  res.json({ ...user.toPublic(req.user.id), emailOrPhone: user.emailOrPhone, birthDate: user.birthDate });
});

// --- Profil public ---
exports.getUser = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, "Utilisateur introuvable");
  res.json(user.toPublic(req.user?.id));
});

// --- Recherche par nom ---
exports.searchUsers = asyncHandler(async (req, res) => {
  const q = (req.query.q || "").trim();
  if (q.length < 2) return res.json([]);
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const users = await User.find({ username: { $regex: safe, $options: "i" } }).limit(20);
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

  const target = await User.findById(targetId).select("followers");
  if (!target) throw new HttpError(404, "Utilisateur introuvable");

  const alreadyFollowing = target.followers.some((f) => f.toString() === meId);
  const op = alreadyFollowing ? "$pull" : "$addToSet";

  await Promise.all([
    User.updateOne({ _id: meId }, { [op]: { following: targetId } }),
    User.updateOne({ _id: targetId }, { [op]: { followers: meId } }),
  ]);

  if (!alreadyFollowing) {
    notify({
      userId: targetId,
      sender: req.user,
      type: "follow",
      content: `${req.user.username} a commencé à te suivre`,
      link: `/u/${meId}`,
    });
  }

  const updated = await User.findById(targetId).select("followers");
  res.json({ following: !alreadyFollowing, followersCount: updated.followers.length });
});

// --- Enregistrement d'un jeton FCM ---
exports.registerFcmToken = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token || typeof token !== "string") throw new HttpError(400, "Jeton manquant");
  await User.updateOne({ _id: req.user.id }, { $addToSet: { fcmTokens: token } });
  res.json({ ok: true });
});
