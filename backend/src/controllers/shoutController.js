const Shout = require("../models/Shout");
const User = require("../models/User");
const MoodEntry = require("../models/MoodEntry");
const { uploadBuffer } = require("../config/cloudinary");
const { getIo } = require("../socket");
const { notify } = require("../utils/notify");
const { rankShouts } = require("../services/echoRanking");
const { getHiddenUserIds } = require("../services/blocks");
const { showsDistress } = require("../services/textSafety");
const { localNow } = require("../services/time");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const { EMOTIONS, CATEGORIES, REACTIONS } = Shout;
const ECHO_WINDOW_DAYS = 7;
const ECHO_CANDIDATES = 400;

const stripEmptyHtml = (html = "") => html.replace(/<p>(\s|<br\s*\/?>)*<\/p>/g, "").trim();
const { htmlToText } = require("../services/html");

const authorIdOf = (s) => (s.user?._id || s.user)?.toString();

// Normalise un shout pour l'API (compteurs + réaction de l'utilisateur courant).
// Shout anonyme : l'auteur est retiré pour tout le monde sauf lui-même.
const formatShout = (shout, viewerId, extra = {}) => {
  const s = shout.toObject ? shout.toObject() : shout;
  const isMine = Boolean(viewerId && authorIdOf(s) === String(viewerId));
  const reactionCounts = {};
  let myReaction = null;
  REACTIONS.forEach((type) => {
    const ids = (s.reactions?.[type] || []).map((id) => id.toString());
    reactionCounts[type] = ids.length;
    if (viewerId && ids.includes(viewerId)) myReaction = type;
  });
  // On n'envoie que les compteurs : la liste des personnes ayant réagi alourdirait chaque shout.
  const { reportsCount, hidden, reactions: _r, ...rest } = s;
  return {
    ...rest,
    anonymous: Boolean(s.anonymous),
    user: s.anonymous && !isMine ? null : rest.user,
    isMine,
    commentsCount: s.commentsCount || 0,
    reactionCounts,
    myReaction,
    ...extra,
  };
};

const populateUser = (query) => query.populate("user", "username avatar");
// Les shouts anonymes n'apparaissent jamais là où l'auteur est déduit (profil, abonnements).
const notAnonymousUnlessMine = (viewerId) => (viewerId ? { $or: [{ anonymous: { $ne: true } }, { user: viewerId }] } : { anonymous: { $ne: true } });

const visibleFilter = (hiddenUsers) => ({
  hidden: { $ne: true },
  ...(hiddenUsers.size ? { user: { $nin: [...hiddenUsers] } } : {}),
});

// Émotion actuelle déclarée par l'utilisateur (check-in ou shout des dernières 48 h).
async function currentEmotion(userId) {
  if (!userId) return null;
  const since = new Date(Date.now() - 48 * 3600 * 1000);
  const [mood, shout] = await Promise.all([
    MoodEntry.findOne({ user: userId, createdAt: { $gte: since } }).sort({ createdAt: -1 }).lean(),
    Shout.findOne({ user: userId, createdAt: { $gte: since } }).sort({ createdAt: -1 }).select("emotion createdAt").lean(),
  ]);
  if (mood && (!shout || mood.createdAt > shout.createdAt)) return mood.emotion;
  return shout?.emotion || null;
}

// -------------------- CRÉER --------------------
exports.createShout = asyncHandler(async (req, res) => {
  const content = stripEmptyHtml(req.body.content || "");
  const emotion = EMOTIONS.includes(req.body.emotion) ? req.body.emotion : "autre";
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : "confession";
  const anonymous = req.body.anonymous === true || req.body.anonymous === "true";

  if (!htmlToText(content) && !req.file) {
    throw new HttpError(400, "Écris quelque chose ou enregistre un audio avant de publier");
  }

  let audio = null;
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { resource_type: "video", folder: "shouts_audio" });
    audio = uploaded.secure_url;
  }

  const shout = await Shout.create({ content, emotion, category, audio, anonymous, user: req.user.id });
  const populated = await populateUser(Shout.findById(shout._id));
  const formatted = formatShout(populated, req.user.id);
  // Les autres ne reçoivent jamais l'auteur d'un shout anonyme ; ses propres appareils, si.
  getIo().except(`user:${req.user.id}`).emit("newShout", formatShout(populated));
  getIo().to(`user:${req.user.id}`).emit("newShout", formatted);

  // « Tu n'es pas seul·e » : combien d'autres personnes ont ressenti la même émotion depuis 24 h.
  const resonanceUsers = await Shout.distinct("user", {
    emotion,
    user: { $ne: req.user.id },
    createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) },
  });

  res.status(201).json({
    ...formatted,
    resonanceCount: resonanceUsers.length,
    // Le client propose des ressources d'aide, sans jamais bloquer la publication.
    support: emotion === "depression" || showsDistress(htmlToText(content)),
  });
});

// -------------------- FIL --------------------
// mode=echo (défaut connecté) : classement d'écho ; sinon chronologique avec filtres.
exports.getShouts = asyncHandler(async (req, res) => {
  const viewerId = req.user?.id;
  const hiddenUsers = await getHiddenUserIds(viewerId);
  const filter = visibleFilter(hiddenUsers);
  if (EMOTIONS.includes(req.query.emotion)) filter.emotion = req.query.emotion;
  if (req.query.audio === "1") filter.audio = { $ne: null };

  if (req.query.following === "1") {
    if (!viewerId) throw new HttpError(401, "Authentification requise");
    const me = await User.findById(viewerId).select("following").lean();
    const ids = [...(me?.following || []).map(String), viewerId].filter((id) => !hiddenUsers.has(id));
    filter.user = { $in: ids };
    Object.assign(filter, notAnonymousUnlessMine(viewerId));
  }

  // Shouts encore sans écho : pour que chacun puisse aider quelqu'un.
  if (req.query.unanswered === "1") {
    filter.commentsCount = { $in: [0, null] };
    filter.createdAt = { $gte: new Date(Date.now() - 48 * 3600 * 1000) };
    REACTIONS.forEach((r) => (filter[`reactions.${r}.0`] = { $exists: false }));
    if (viewerId) filter.user = { ...(filter.user || {}), $ne: viewerId };
  }

  if (req.query.mode === "echo" && viewerId && req.query.unanswered !== "1") {
    return sendEchoFeed(req, res, filter, viewerId);
  }

  const { limit, before } = parsePagination({ ...req.query, before: req.query.before || req.query.cursor });
  if (before) filter.createdAt = { ...(filter.createdAt || {}), $lt: before };
  const shouts = await populateUser(Shout.find(filter).sort({ createdAt: -1 }).limit(limit + 1));
  const hasMore = shouts.length > limit;
  const items = shouts.slice(0, limit).map((s) => formatShout(s, viewerId));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

async function sendEchoFeed(req, res, filter, viewerId) {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const offset = Math.max(parseInt(req.query.cursor, 10) || 0, 0);

  const since = new Date(Date.now() - ECHO_WINDOW_DAYS * 24 * 3600 * 1000);
  const [candidates, me, viewerEmotion] = await Promise.all([
    Shout.find({ ...filter, createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(ECHO_CANDIDATES)
      .select("user anonymous emotion createdAt commentsCount reportsCount reactions")
      .lean(),
    User.findById(viewerId).select("following").lean(),
    currentEmotion(viewerId),
  ]);

  const ranked = rankShouts(
    candidates.map((s) => ({
      _id: s._id,
      // Anonyme : aucun lien avec l'auteur dans le classement (pas de « Tu suis cette personne »).
      userId: s.anonymous && s.user.toString() !== viewerId ? `anon:${s._id}` : s.user.toString(),
      emotion: s.emotion,
      createdAt: s.createdAt,
      commentsCount: s.commentsCount || 0,
      reportsCount: s.reportsCount || 0,
      reactionCount: REACTIONS.reduce((n, r) => n + (s.reactions?.[r]?.length || 0), 0),
    })),
    { viewerId, viewerEmotion, following: new Set((me?.following || []).map(String)), now: Date.now() }
  );

  const page = ranked.slice(offset, offset + limit);
  const docs = await populateUser(Shout.find({ _id: { $in: page.map((p) => p.id) } }));
  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  const items = page
    .filter((p) => byId.has(p.id))
    .map((p) => formatShout(byId.get(p.id), viewerId, { reason: p.reason }));

  const nextOffset = offset + limit;
  res.json({ items, nextCursor: nextOffset < ranked.length ? String(nextOffset) : null, viewerEmotion });
}

// -------------------- SHOUTS D'UN UTILISATEUR --------------------
exports.getUserShouts = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Utilisateur introuvable");
  const hiddenUsers = await getHiddenUserIds(req.user?.id);
  if (hiddenUsers.has(req.params.id)) return res.json({ items: [], nextCursor: null });

  const { limit, before } = parsePagination(req.query, { defaultLimit: 30, maxLimit: 100 });
  const filter = { user: req.params.id, hidden: { $ne: true }, ...notAnonymousUnlessMine(req.user?.id) };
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
  if (!shout || shout.hidden) throw new HttpError(404, "Shout introuvable");
  const hiddenUsers = await getHiddenUserIds(req.user?.id);
  if (shout.user && hiddenUsers.has(shout.user._id.toString())) throw new HttpError(404, "Shout introuvable");
  res.json(formatShout(shout, req.user?.id));
});

// -------------------- RÉAGIR (bascule) --------------------
exports.reactToShout = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const type = req.body.reactionType || req.body.type;
  if (!isValidId(id)) throw new HttpError(404, "Shout introuvable");
  if (!REACTIONS.includes(type)) throw new HttpError(400, "Type de réaction invalide");

  const shout = await Shout.findById(id).select("reactions user hidden");
  if (!shout || shout.hidden) throw new HttpError(404, "Shout introuvable");

  const userId = req.user.id;
  const hadSame = (shout.reactions[type] || []).some((u) => u.toString() === userId);

  const pull = Object.fromEntries(REACTIONS.map((r) => [`reactions.${r}`, userId]));
  await Shout.updateOne({ _id: id }, { $pull: pull });
  if (!hadSame) await Shout.updateOne({ _id: id }, { $addToSet: { [`reactions.${type}`]: userId } });

  const updated = formatShout(await populateUser(Shout.findById(id)), userId);
  getIo().emit("updateReaction", { shoutId: id, reactionCounts: updated.reactionCounts });

  if (!hadSame) {
    notify({
      userId: shout.user.toString(),
      sender: req.user,
      type: "reaction",
      data: { reaction: type },
      link: `/shout/${id}`,
      groupKey: `reaction:${id}`,
    });
  }

  res.json(updated);
});

// -------------------- ACTIVER / DÉSACTIVER LES ÉCHOS --------------------
exports.toggleComments = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Shout introuvable");
  const shout = await Shout.findById(req.params.id).select("user commentsDisabled");
  if (!shout) throw new HttpError(404, "Shout introuvable");
  if (shout.user.toString() !== req.user.id) throw new HttpError(403, "Action non autorisée");
  shout.commentsDisabled = !shout.commentsDisabled;
  await shout.save();
  res.json({ commentsDisabled: shout.commentsDisabled });
});

// -------------------- STATISTIQUES DE RÉSONANCE --------------------
exports.getResonance = asyncHandler(async (req, res) => {
  const emotion = EMOTIONS.includes(req.query.emotion) ? req.query.emotion : null;
  if (!emotion) throw new HttpError(400, "Émotion invalide");
  const users = await Shout.distinct("user", {
    emotion,
    user: { $ne: req.user?.id },
    createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) },
  });
  res.json({ emotion, count: users.length, day: localNow(req.query.tz).day });
});

// -------------------- SUPPRIMER --------------------
exports.deleteShout = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Shout introuvable");
  const shout = await Shout.findById(req.params.id).select("user");
  if (!shout) throw new HttpError(404, "Shout introuvable");
  if (shout.user.toString() !== req.user.id) throw new HttpError(403, "Action non autorisée");

  await shout.deleteOne();
  await require("../models/Comment").deleteMany({ shout: req.params.id });
  getIo().emit("shoutDeleted", { shoutId: req.params.id });
  res.json({ message: "Shout supprimé" });
});

exports.formatShout = formatShout;
