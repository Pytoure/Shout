const Shout = require("../models/Shout");
const User = require("../models/User");
const { uploadBuffer } = require("../config/cloudinary");
const { getIo } = require("../socket");
const { notify } = require("../utils/notify");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const { EMOTIONS, CATEGORIES, REACTIONS } = Shout;
const REACTION_LABELS = { like: "aimé", empathie: "réagi avec empathie à", compassion: "réagi avec compassion à", soutien: "soutenu" };

const stripEmptyHtml = (html = "") => html.replace(/<p>(\s|<br\s*\/?>)*<\/p>/g, "").trim();
const htmlToText = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

// Normalise un shout pour l'API (compteurs + réaction de l'utilisateur courant).
const formatShout = (shout, viewerId) => {
  const s = shout.toObject ? shout.toObject() : shout;
  const reactions = {};
  const reactionCounts = {};
  let myReaction = null;
  REACTIONS.forEach((type) => {
    const ids = (s.reactions?.[type] || []).map((id) => id.toString());
    reactions[type] = ids;
    reactionCounts[type] = ids.length;
    if (viewerId && ids.includes(viewerId)) myReaction = type;
  });
  return { ...s, reactions, reactionCounts, myReaction };
};

const populateUser = (query) => query.populate("user", "username avatar");

// -------------------- CRÉER --------------------
exports.createShout = asyncHandler(async (req, res) => {
  const content = stripEmptyHtml(req.body.content || "");
  const emotion = EMOTIONS.includes(req.body.emotion) ? req.body.emotion : "autre";
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : "confession";

  if (!htmlToText(content) && !req.file) {
    throw new HttpError(400, "Écris quelque chose ou enregistre un audio avant de publier");
  }

  let audio = null;
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { resource_type: "video", folder: "shouts_audio" });
    audio = uploaded.secure_url;
  }

  const shout = await Shout.create({ content, emotion, category, audio, user: req.user.id });
  const populated = await populateUser(Shout.findById(shout._id));
  const formatted = formatShout(populated);

  getIo().emit("newShout", formatted);
  res.status(201).json(formatted);
});

// -------------------- FIL --------------------
exports.getShouts = asyncHandler(async (req, res) => {
  const { limit, before } = parsePagination(req.query);
  const filter = {};
  if (before) filter.createdAt = { $lt: before };
  if (EMOTIONS.includes(req.query.emotion)) filter.emotion = req.query.emotion;
  if (req.query.audio === "1") filter.audio = { $ne: null };

  if (req.query.following === "1") {
    if (!req.user) throw new HttpError(401, "Authentification requise");
    const me = await User.findById(req.user.id).select("following");
    filter.user = { $in: [...(me?.following || []), req.user.id] };
  }

  const shouts = await populateUser(Shout.find(filter).sort({ createdAt: -1 }).limit(limit + 1));
  const hasMore = shouts.length > limit;
  const items = shouts.slice(0, limit).map((s) => formatShout(s, req.user?.id));

  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

// -------------------- SHOUTS D'UN UTILISATEUR --------------------
exports.getUserShouts = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const { limit, before } = parsePagination(req.query, { defaultLimit: 30, maxLimit: 100 });
  const filter = { user: req.params.id };
  if (before) filter.createdAt = { $lt: before };

  const shouts = await populateUser(Shout.find(filter).sort({ createdAt: -1 }).limit(limit + 1));
  const hasMore = shouts.length > limit;
  const items = shouts.slice(0, limit).map((s) => formatShout(s, req.user?.id));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

// -------------------- DÉTAIL --------------------
exports.getShout = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Shout introuvable");
  const shout = await populateUser(Shout.findById(req.params.id));
  if (!shout) throw new HttpError(404, "Shout introuvable");
  res.json(formatShout(shout, req.user?.id));
});

// -------------------- RÉAGIR (bascule) --------------------
exports.reactToShout = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const type = req.body.reactionType || req.body.type;
  if (!isValidId(id)) throw new HttpError(404, "Shout introuvable");
  if (!REACTIONS.includes(type)) throw new HttpError(400, "Type de réaction invalide");

  const shout = await Shout.findById(id).select("reactions user");
  if (!shout) throw new HttpError(404, "Shout introuvable");

  const userId = req.user.id;
  const hadSame = (shout.reactions[type] || []).some((u) => u.toString() === userId);

  const pull = Object.fromEntries(REACTIONS.map((r) => [`reactions.${r}`, userId]));
  await Shout.updateOne({ _id: id }, { $pull: pull });
  if (!hadSame) await Shout.updateOne({ _id: id }, { $addToSet: { [`reactions.${type}`]: userId } });

  const updated = formatShout(await populateUser(Shout.findById(id)), userId);
  getIo().emit("updateReaction", { shoutId: id, reactions: updated.reactions, reactionCounts: updated.reactionCounts });

  if (!hadSame) {
    notify({
      userId: shout.user.toString(),
      sender: req.user,
      type: "reaction",
      content: `${req.user.username} a ${REACTION_LABELS[type]} ton shout`,
      link: `/shout/${id}`,
    });
  }

  res.json(updated);
});

// -------------------- SUPPRIMER --------------------
exports.deleteShout = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Shout introuvable");
  const shout = await Shout.findById(req.params.id).select("user");
  if (!shout) throw new HttpError(404, "Shout introuvable");
  if (shout.user.toString() !== req.user.id) throw new HttpError(403, "Action non autorisée");

  await shout.deleteOne();
  getIo().emit("shoutDeleted", { shoutId: req.params.id });
  res.json({ message: "Shout supprimé" });
});
