const Post = require("../models/Post");
const { uploadBuffer, signUpload, isOwnCloudinaryUrl } = require("../config/cloudinary");
const { notify } = require("../utils/notify");
const { getHiddenUserIds } = require("../services/blocks");
const { reachMilestone } = require("../services/milestones");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");
const { forYouPage } = require("../services/postFeed");
const PostView = require("../models/PostView");

const { REACTIONS } = Post;

const parseList = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 20);
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 20) : [];
  } catch {
    return String(value).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
  }
};

const formatPost = (p, viewerId) => {
  const author = p.userId && p.userId.username !== undefined ? p.userId : null;
  const mine = viewerId ? p.reactions.find((r) => r.userId.toString() === viewerId) : null;
  return {
    _id: p._id,
    user: author
      ? {
          _id: author._id,
          username: author.username,
          avatar: author.avatar,
          isFollowed: viewerId ? (author.followers || []).some((f) => f.toString() === viewerId) : false,
        }
      : null,
    mediaUrl: p.mediaUrl,
    mediaType: p.mediaType,
    // Carrousel : tous les médias dans l'ordre (les anciennes publications n'en ont qu'un).
    media: p.media?.length
      ? p.media.map((m) => ({ url: m.url, type: m.type, width: m.width || null, height: m.height || null, duration: m.duration || null }))
      : [{ url: p.mediaUrl, type: p.mediaType, width: p.width || null, height: p.height || null, duration: p.duration || null }],
    width: p.width || null,
    height: p.height || null,
    duration: p.duration || null,
    commentsCount: p.commentsCount || 0,
    caption: p.caption,
    tags: (p.tags || []).map((t) => t.label),
    emotions: (p.emotions || []).map((e) => e.type),
    reactionCounts: p.countReactions(),
    myReaction: mine ? mine.type : null,
    createdAt: p.createdAt,
  };
};

const populateAuthor = (query) => query.populate("userId", "username avatar followers");

// --- Signature pour l'envoi direct des médias vers Cloudinary ---
exports.getUploadSignature = asyncHandler(async (req, res) => {
  if (!process.env.CLOUD_API_SECRET) throw new HttpError(503, "Envoi de médias indisponible");
  res.json(signUpload({ folder: "posts" }));
});

// --- Créer un ou plusieurs posts (un par média) ---
// Deux modes : médias déjà envoyés à Cloudinary par le navigateur (JSON `media`),
// ou fichiers multipart envoyés au serveur (petits fichiers, anciens clients).
exports.createPost = asyncHandler(async (req, res) => {
  let media = [];
  if (Array.isArray(req.body.media)) {
    const dim = (v, max) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.min(Math.round(Number(v)), max) : null);
    media = req.body.media.slice(0, 10).map((m) => ({
      url: m?.url,
      type: m?.type === "video" ? "video" : "image",
      width: dim(m?.width, 20000),
      height: dim(m?.height, 20000),
      duration: dim(m?.duration, 3600),
    }));
    if (!media.length || media.some((m) => !isOwnCloudinaryUrl(m.url))) {
      throw new HttpError(400, "Médias invalides");
    }
  } else if (req.files?.length) {
    for (const file of req.files) {
      const type = file.mimetype.startsWith("video") ? "video" : "image";
      const uploaded = await uploadBuffer(file.buffer, { resource_type: type, folder: "posts" });
      media.push({ url: uploaded.secure_url, type });
    }
  } else {
    throw new HttpError(400, "Aucun fichier envoyé");
  }

  const caption = (req.body.caption || "").trim().slice(0, 2200);
  const tags = parseList(req.body.tags).map((t) => ({ label: t.replace(/^#/, ""), relevance: 1 }));
  const emotions = parseList(req.body.emotions).map((e) => ({ type: e.replace(/^@/, ""), intensity: 0.5 }));

  // Une seule publication, quel que soit le nombre de médias : affichée en carrousel.
  const [cover] = media;
  const created = await Post.create({
    userId: req.user.id,
    mediaUrl: cover.url,
    mediaType: cover.type,
    width: cover.width || null,
    height: cover.height || null,
    duration: cover.duration || null,
    media: media.length > 1 ? media.map((m) => ({ url: m.url, type: m.type, width: m.width || null, height: m.height || null, duration: m.duration || null })) : undefined,
    caption,
    tags,
    emotions,
  });

  const populated = await populateAuthor(Post.findById(created._id));
  // Tableau conservé pour la compatibilité avec les anciennes versions de l'app.
  res.status(201).json([formatPost(populated, req.user.id)]);
});

// --- Fil des posts ---
// ?mode=foryou : classement personnalisé, pagination par « page:graine » (ordre stable entre les pages)
exports.getPosts = asyncHandler(async (req, res) => {
  const { limit, before } = parsePagination(req.query, { defaultLimit: 10 });
  const hiddenUsers = await getHiddenUserIds(req.user?.id);
  if (req.query.mode === "foryou") {
    const [p, s] = String(req.query.cursor || "").split(":");
    const page = Math.max(0, parseInt(p, 10) || 0);
    const seed = s || Math.random().toString(36).slice(2, 8);
    const { ids, hasMore } = await forYouPage({ userId: req.user?.id, hiddenUsers, type: req.query.type, page, pageSize: limit, seed });
    const docs = await populateAuthor(Post.find({ _id: { $in: ids } }));
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    const items = ids.map((id) => byId.get(id)).filter(Boolean).map((d) => formatPost(d, req.user?.id));
    return res.json({ items, nextCursor: hasMore ? `${page + 1}:${seed}` : null });
  }
  const filter = { hidden: { $ne: true }, ...(hiddenUsers.size ? { userId: { $nin: [...hiddenUsers] } } : {}) };
  if (before) filter.createdAt = { $lt: before };
  if (req.query.type === "video" || req.query.type === "image") filter.mediaType = req.query.type;
  // Onglet « Abonnements » : seulement les personnes que je suis.
  if (req.query.following === "1") {
    if (!req.user) return res.json({ items: [], nextCursor: null });
    const me = await require("../models/User").findById(req.user.id).select("following").lean();
    filter.userId = { $in: me?.following || [], ...(hiddenUsers.size ? { $nin: [...hiddenUsers] } : {}) };
  }

  const posts = await populateAuthor(Post.find(filter).sort({ createdAt: -1 }).limit(limit + 1));
  const hasMore = posts.length > limit;
  const items = posts.slice(0, limit).map((p) => formatPost(p, req.user?.id));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

// --- Posts d'un utilisateur ---
exports.getUserPosts = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.userId)) throw new HttpError(404, "Utilisateur introuvable");
  const hiddenUsers = await getHiddenUserIds(req.user?.id);
  if (hiddenUsers.has(req.params.userId)) return res.json([]);
  const posts = await populateAuthor(Post.find({ userId: req.params.userId, hidden: { $ne: true } }).sort({ createdAt: -1 }).limit(100));
  res.json(posts.map((p) => formatPost(p, req.user?.id)));
});

// --- Détail ---
exports.getPost = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Post introuvable");
  const post = await populateAuthor(Post.findById(req.params.id));
  if (!post || post.hidden) throw new HttpError(404, "Post introuvable");
  res.json(formatPost(post, req.user?.id));
});

// --- Réaction (une seule par utilisateur, re-cliquer la retire) ---
exports.reactToPost = asyncHandler(async (req, res) => {
  const { postId, type } = req.body;
  if (!isValidId(postId)) throw new HttpError(404, "Post introuvable");
  if (!REACTIONS.includes(type)) throw new HttpError(400, "Type de réaction invalide");

  const post = await Post.findById(postId);
  if (!post) throw new HttpError(404, "Post introuvable");

  const userId = req.user.id;
  const existing = post.reactions.find((r) => r.userId.toString() === userId);
  let added = false;

  if (existing && existing.type === type) {
    post.reactions = post.reactions.filter((r) => r.userId.toString() !== userId);
  } else if (existing) {
    existing.type = type;
  } else {
    post.reactions.push({ userId, type });
    added = true;
  }
  await post.save();

  if (added) {
    notify({
      userId: post.userId.toString(),
      sender: req.user,
      type: "reaction",
      data: { target: "post", reaction: type },
      link: `/post/${postId}`,
      groupKey: `reaction:post:${postId}`,
    });
  }

  const mine = post.reactions.find((r) => r.userId.toString() === userId);
  res.json({ reactionCounts: post.countReactions(), myReaction: mine ? mine.type : null });
});

// --- Supprimer ---
exports.deletePost = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Post introuvable");
  const post = await Post.findById(req.params.id).select("userId");
  if (!post) throw new HttpError(404, "Post introuvable");
  if (post.userId.toString() !== req.user.id) throw new HttpError(403, "Action non autorisée");
  await post.deleteOne();
  await require("../models/PostComment").deleteMany({ post: post._id });
  res.json({ message: "Publication supprimée" });
});

// --- Temps de visionnage (envoyé par lots par l'app) ---
// Chaque événement : { postId, watchMs, durationMs?, completed? }. Sert au classement « Pour toi ».
exports.recordViews = asyncHandler(async (req, res) => {
  const events = Array.isArray(req.body.events) ? req.body.events.slice(0, 50) : [];
  const valid = events.filter((e) => isValidId(e?.postId) && Number.isFinite(Number(e.watchMs)) && Number(e.watchMs) >= 300);
  if (!valid.length) return res.status(204).end();
  const posts = await Post.find({ _id: { $in: valid.map((e) => e.postId) } }).select("userId mediaType").lean();
  const byId = new Map(posts.map((p) => [String(p._id), p]));

  for (const e of valid) {
    const post = byId.get(String(e.postId));
    if (!post || String(post.userId) === req.user.id) continue; // ses propres vues ne comptent pas
    const watchMs = Math.min(Number(e.watchMs), 10 * 60 * 1000);
    const duration = Number(e.durationMs) > 0 ? Number(e.durationMs) : post.mediaType === "image" ? 4000 : null;
    const ratio = duration ? Math.min(1, watchMs / duration) : 0;
    const completed = Boolean(e.completed) || ratio >= 0.95;
    const before = await PostView.findOneAndUpdate(
      { user: req.user.id, post: post._id },
      { $inc: { plays: 1, watchMs }, $max: { ratio }, $set: { author: post.userId, ...(completed ? { completed: true } : {}) } },
      { upsert: true, new: false }
    );
    // Statistiques globales : une lecture par personne et par jour au plus, pour éviter les abus.
    const fresh = !before || Date.now() - new Date(before.updatedAt).getTime() > 24 * 3600 * 1000;
    if (fresh) {
      const after = await Post.findOneAndUpdate({ _id: post._id }, { $inc: { plays: 1, watchRatioSum: ratio, completions: completed ? 1 : 0 } }, { new: true, projection: { plays: 1 } }).lean();
      if (!before && after) reachMilestone({ kind: "post", id: String(post._id), authorId: post.userId, count: after.plays });
    }
  }
  res.status(204).end();
});

// Compatibilité : ancienne route /api/posts/follow/:userId
exports.toggleFollow = require("./userController").toggleFollow;

