const Post = require("../models/Post");
const { uploadBuffer } = require("../config/cloudinary");
const { notify } = require("../utils/notify");
const { asyncHandler, HttpError, isValidId, parsePagination } = require("../utils/http");

const { REACTIONS } = Post;

const parseList = (value) => {
  if (!value) return [];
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
    caption: p.caption,
    tags: (p.tags || []).map((t) => t.label),
    emotions: (p.emotions || []).map((e) => e.type),
    reactionCounts: p.countReactions(),
    myReaction: mine ? mine.type : null,
    createdAt: p.createdAt,
  };
};

const populateAuthor = (query) => query.populate("userId", "username avatar followers");

// --- Créer un ou plusieurs posts (un par média) ---
exports.createPost = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw new HttpError(400, "Aucun fichier envoyé");

  const caption = (req.body.caption || "").trim().slice(0, 2200);
  const tags = parseList(req.body.tags).map((t) => ({ label: t.replace(/^#/, ""), relevance: 1 }));
  const emotions = parseList(req.body.emotions).map((e) => ({ type: e.replace(/^@/, ""), intensity: 0.5 }));

  const created = [];
  for (const [i, file] of req.files.entries()) {
    const mediaType = file.mimetype.startsWith("video") ? "video" : "image";
    const uploaded = await uploadBuffer(file.buffer, { resource_type: mediaType, folder: "posts" });
    const post = await Post.create({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      caption: i === 0 ? caption : "",
      tags: i === 0 ? tags : [],
      emotions: i === 0 ? emotions : [],
    });
    created.push(post);
  }

  const populated = await populateAuthor(Post.find({ _id: { $in: created.map((p) => p._id) } }));
  res.status(201).json(populated.map((p) => formatPost(p, req.user.id)));
});

// --- Fil des posts ---
exports.getPosts = asyncHandler(async (req, res) => {
  const { limit, before } = parsePagination(req.query, { defaultLimit: 10 });
  const filter = before ? { createdAt: { $lt: before } } : {};
  if (req.query.type === "video" || req.query.type === "image") filter.mediaType = req.query.type;

  const posts = await populateAuthor(Post.find(filter).sort({ createdAt: -1 }).limit(limit + 1));
  const hasMore = posts.length > limit;
  const items = posts.slice(0, limit).map((p) => formatPost(p, req.user?.id));
  res.json({ items, nextCursor: hasMore ? items[items.length - 1].createdAt : null });
});

// --- Posts d'un utilisateur ---
exports.getUserPosts = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.userId)) throw new HttpError(404, "Utilisateur introuvable");
  const posts = await populateAuthor(Post.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(100));
  res.json(posts.map((p) => formatPost(p, req.user?.id)));
});

// --- Détail ---
exports.getPost = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) throw new HttpError(404, "Post introuvable");
  const post = await populateAuthor(Post.findById(req.params.id));
  if (!post) throw new HttpError(404, "Post introuvable");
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
      content: `${req.user.username} a réagi à ta publication`,
      link: `/post/${postId}`,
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
  res.json({ message: "Publication supprimée" });
});

// Compatibilité : ancienne route /api/posts/follow/:userId
exports.toggleFollow = require("./userController").toggleFollow;

