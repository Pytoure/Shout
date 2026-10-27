// Fil « Pour toi » personnalisé : candidats récents, profil de goûts, classement, pagination stable.
const Post = require("../models/Post");
const PostView = require("../models/PostView");
const PostComment = require("../models/PostComment");
const User = require("../models/User");
const { rankPosts, buildProfile } = require("./postRanking");

const CANDIDATES = 400;
const WINDOW_DAYS = 90;

const shape = (p) => ({
  _id: p._id,
  author: p.userId,
  createdAt: p.createdAt,
  tags: (p.tags || []).map((t) => t.label),
  emotions: (p.emotions || []).map((e) => e.type),
  stats: {
    likes: (p.reactions || []).filter((r) => r.type === "like").length,
    comments: p.commentsCount || 0,
    plays: p.plays || 0,
    completions: p.completions || 0,
    watchRatioSum: p.watchRatioSum || 0,
  },
});

async function profileFor(userId) {
  if (!userId) return null;
  const [views, liked, comments, me] = await Promise.all([
    PostView.find({ user: userId }).sort({ updatedAt: -1 }).limit(300).populate("post", "userId tags emotions").lean(),
    Post.find({ "reactions.userId": userId }).sort({ createdAt: -1 }).limit(200).select("userId tags emotions").lean(),
    PostComment.find({ user: userId }).sort({ createdAt: -1 }).limit(100).populate("post", "userId tags emotions").lean(),
    User.findById(userId).select("following").lean(),
  ]);
  const toP = (p) => (p ? { author: p.userId, tags: (p.tags || []).map((t) => t.label), emotions: (p.emotions || []).map((e) => e.type) } : null);
  return buildProfile({
    views: views.map((v) => ({ postId: v.post?._id || v.post, post: toP(v.post), ratio: v.ratio, completed: v.completed, watchMs: v.watchMs })),
    liked: liked.map(toP),
    commented: comments.map((c) => toP(c.post)),
    following: me?.following || [],
  });
}

/**
 * @returns {Promise<{ ids: string[], hasMore: boolean }>} identifiants de la page demandée
 */
async function forYouPage({ userId, hiddenUsers, type, page = 0, pageSize = 16, seed = "0" }) {
  const filter = { hidden: { $ne: true }, createdAt: { $gte: new Date(Date.now() - WINDOW_DAYS * 24 * 3600 * 1000) } };
  if (hiddenUsers?.size) filter.userId = { $nin: [...hiddenUsers] };
  if (type === "video" || type === "image") filter.mediaType = type;
  let candidates = await Post.find(filter).sort({ createdAt: -1 }).limit(CANDIDATES).select("userId createdAt tags emotions reactions commentsCount plays completions watchRatioSum").lean();
  // Communauté jeune : si la fenêtre est vide, on prend les plus récentes quelle que soit leur date.
  if (!candidates.length) {
    delete filter.createdAt;
    candidates = await Post.find(filter).sort({ createdAt: -1 }).limit(CANDIDATES).select("userId createdAt tags emotions reactions commentsCount plays completions watchRatioSum").lean();
  }
  const ranked = rankPosts(candidates.map(shape), await profileFor(userId), { seed, viewerId: userId });
  const start = page * pageSize;
  return { ids: ranked.slice(start, start + pageSize), hasMore: ranked.length > start + pageSize };
}

module.exports = { forYouPage, profileFor };
