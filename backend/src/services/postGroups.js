// Réparation : avant les carrousels, une publication de plusieurs médias était enregistrée en
// plusieurs publications (créées au même instant, légende seulement sur la première).
// On les regroupe en une seule publication à plusieurs médias. Idempotent.
const Post = require("../models/Post");
const PostComment = require("../models/PostComment");
const PostView = require("../models/PostView");

const WINDOW_MS = 3000;

/** Groupes à fusionner parmi des publications triées par auteur puis date de création. */
function findGroups(posts) {
  const groups = [];
  let cur = null;
  for (const p of posts) {
    const sameBatch =
      cur &&
      String(cur[0].userId) === String(p.userId) &&
      new Date(p.createdAt) - new Date(cur[0].createdAt) <= WINDOW_MS &&
      !p.caption && !(p.tags || []).length && !(p.media || []).length && !p.hidden;
    if (sameBatch) cur.push(p);
    else {
      if (cur && cur.length > 1) groups.push(cur);
      cur = (p.media || []).length || p.hidden ? null : [p];
    }
  }
  if (cur && cur.length > 1) groups.push(cur);
  return groups;
}

async function regroupSplitPosts() {
  const posts = await Post.find({}).sort({ userId: 1, createdAt: 1, _id: 1 })
    .select("userId createdAt caption tags media hidden mediaUrl mediaType width height duration reactions commentsCount plays completions watchRatioSum").lean();
  const groups = findGroups(posts);
  for (const [head, ...rest] of groups) {
    const all = [head, ...rest];
    const reactions = new Map();
    all.forEach((p) => (p.reactions || []).forEach((r) => !reactions.has(String(r.userId)) && reactions.set(String(r.userId), r)));
    const sum = (k) => all.reduce((n, p) => n + (p[k] || 0), 0);
    const ids = rest.map((p) => p._id);
    await Post.updateOne(
      { _id: head._id },
      {
        $set: {
          media: all.map((p) => ({ url: p.mediaUrl, type: p.mediaType, width: p.width || null, height: p.height || null, duration: p.duration || null })),
          reactions: [...reactions.values()],
          commentsCount: sum("commentsCount"),
          plays: sum("plays"),
          completions: sum("completions"),
          watchRatioSum: sum("watchRatioSum"),
        },
      }
    );
    await PostComment.updateMany({ post: { $in: ids } }, { $set: { post: head._id } });
    await PostView.deleteMany({ post: { $in: ids } });
    await Post.deleteMany({ _id: { $in: ids } });
  }
  if (groups.length) console.log(`🧩 Carrousels : ${groups.length} publication(s) regroupée(s)`);
  return groups.length;
}

module.exports = { regroupSplitPosts, findGroups };
