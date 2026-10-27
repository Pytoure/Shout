// Classement personnalisé du fil « Pour toi » (photos et vidéos) — fonctions pures, testées.
//
// Score d'une publication = fraîcheur + qualité (ce que tout le monde en pense) + affinité
// (ce que CETTE personne aime : auteurs, hashtags, émotions) + une part de découverte,
// le tout atténué si elle l'a déjà vue. Ensuite, on évite d'enchaîner le même auteur.

const HOUR = 3600 * 1000;
const W = { fresh: 0.3, quality: 0.27, affinity: 0.33, explore: 0.1 };

/** Pseudo-aléatoire stable (même graine → même ordre : la pagination reste cohérente). */
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** Qualité « bayésienne » : peu de vues → on reste prudent (évite qu'un seul j'aime fasse exploser un score). */
function quality(p) {
  const s = p.stats || {};
  const engaged = (s.likes || 0) + 2 * (s.comments || 0) + 1.5 * (s.completions || 0) + 0.5 * (s.watchRatioSum || 0);
  return Math.min(1, (engaged + 1) / ((s.plays || 0) + 8));
}

const norm = (map, key) => {
  if (!map || !key || !map.size) return 0;
  const v = map.get(String(key)) || 0;
  const max = Math.max(...map.values());
  return max > 0 ? Math.max(-1, v / max) : 0;
};

/**
 * Profil de goûts à partir de l'historique (vues, j'aime, commentaires).
 * @param {{post:{author, tags:string[], emotions:string[]}, ratio:number, completed?:boolean, watchMs?:number}[]} views
 * @param {{author, tags, emotions}[]} liked
 * @param {{author, tags, emotions}[]} commented
 */
function buildProfile({ views = [], liked = [], commented = [], following = [] } = {}) {
  const authors = new Map(), tags = new Map(), emotions = new Map(), seen = new Map();
  const bump = (p, w) => {
    if (!p) return;
    const a = String(p.author);
    authors.set(a, (authors.get(a) || 0) + w);
    (p.tags || []).forEach((t) => tags.set(t, (tags.get(t) || 0) + w * 0.8));
    (p.emotions || []).forEach((e) => emotions.set(e, (emotions.get(e) || 0) + w * 0.7));
  };
  views.forEach((v) => {
    if (v.postId) seen.set(String(v.postId), Math.max(seen.get(String(v.postId)) || 0, v.ratio || 0));
    // passé en moins de 2 s : signal négatif léger
    const skipped = (v.ratio || 0) < 0.15 && (v.watchMs || 0) < 2000;
    bump(v.post, skipped ? -0.4 : (v.ratio || 0) + (v.completed ? 0.5 : 0));
  });
  liked.forEach((p) => bump(p, 2));
  commented.forEach((p) => bump(p, 3));
  return { authors, tags, emotions, seen, following: new Set(following.map(String)) };
}

function affinity(p, profile) {
  if (!profile) return 0;
  const a = norm(profile.authors, p.author);
  const t = Math.max(0, ...(p.tags || []).map((x) => norm(profile.tags, x)));
  const e = Math.max(0, ...(p.emotions || []).map((x) => norm(profile.emotions, x)));
  const f = profile.following.has(String(p.author)) ? 0.35 : 0;
  return Math.max(-0.5, Math.min(1, a * 0.45 + t * 0.3 + e * 0.2 + f));
}

/**
 * @param {{_id, author, createdAt, tags, emotions, stats}[]} posts
 * @param {ReturnType<buildProfile>} profile
 * @returns {string[]} identifiants dans l'ordre de présentation
 */
function rankPosts(posts, profile, { now = Date.now(), seed = "0", viewerId = null } = {}) {
  const scored = posts.map((p) => {
    const ageH = Math.max(0, (now - new Date(p.createdAt).getTime()) / HOUR);
    const fresh = Math.exp(-ageH / 72);
    const seenRatio = profile?.seen.get(String(p._id)) || 0;
    const seenPenalty = seenRatio >= 0.8 ? 0.85 : seenRatio > 0 ? 0.45 : 0;
    const own = viewerId && String(p.author) === String(viewerId) ? 0.5 : 0;
    const score =
      (W.fresh * fresh + W.quality * quality(p) + W.affinity * affinity(p, profile) + W.explore * seeded(`${p._id}:${seed}`)) *
      (1 - seenPenalty) *
      (1 - own);
    return { id: String(p._id), author: String(p.author), score };
  });
  scored.sort((a, b) => b.score - a.score);

  // Diversité : pas deux fois le même auteur parmi les 2 derniers, si on peut l'éviter.
  const out = [];
  const pool = scored.slice();
  while (pool.length) {
    const recent = out.slice(-2).map((x) => x.author);
    const i = pool.findIndex((x) => !recent.includes(x.author));
    out.push(pool.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out.map((x) => x.id);
}

module.exports = { rankPosts, buildProfile, quality, affinity, seeded };
