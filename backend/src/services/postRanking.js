// Classement personnalisé du fil « Pour toi » (photos et vidéos) — fonctions pures, testées.
//
// Score d'une publication = fraîcheur + qualité (ce que tout le monde en pense) + affinité
// (ce que CETTE personne aime : auteurs, hashtags, émotions) + une part de découverte
// + le « bassin de trafic » (façon TikTok), le tout atténué si elle l'a déjà vue.
//  - Mémoire courte : ce qui vient d'être regardé pèse beaucoup plus que l'historique ancien,
//    et la session en cours compte double : le fil comprend en quelques vidéos.
//  - Bassins de trafic : chaque nouvelle publication est montrée à un petit public test ;
//    si elle retient mieux que la moyenne, elle est poussée vers un public plus large.
//  - « Pas intéressé » : l'auteur et les hashtags concernés reculent nettement.
// Ensuite, on évite d'enchaîner le même auteur.

const HOUR = 3600 * 1000;
const W = { fresh: 0.3, quality: 0.27, affinity: 0.33, explore: 0.1, pool: 0.12 };
const TEST_POOL = 30; // lectures du public test

// Centres d'intérêt choisis au démarrage → hashtags correspondants.
const TOPIC_TAGS = {
  humour: ["humour", "drole", "lol", "blague", "meme", "memes"], musique: ["musique", "music", "rap", "son", "chant", "afro"],
  danse: ["danse", "dance", "choré", "chore"], sport: ["sport", "fitness", "muscu", "basket", "running"], foot: ["foot", "football", "soccer"],
  mode: ["mode", "outfit", "style", "fashion"], beaute: ["beaute", "beauté", "makeup", "maquillage", "skincare", "cheveux"],
  gaming: ["gaming", "jeux", "jeu", "game", "fifa", "fortnite"], etudes: ["etudes", "études", "bac", "fac", "cours", "revisions", "révisions"],
  amour: ["amour", "love", "couple", "crush"], amitie: ["amitie", "amitié", "amis", "potes", "bff"], voyage: ["voyage", "travel", "vacances"],
  food: ["food", "cuisine", "recette", "miam"], art: ["art", "dessin", "photo", "peinture"], motivation: ["motivation", "mindset", "objectifs"],
  cinema: ["cinema", "cinéma", "film", "series", "séries", "anime"], tech: ["tech", "code", "ia", "informatique"], nature: ["nature", "mer", "plage", "sunset"],
};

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
  const max = Math.max(...[...map.values()].map(Math.abs)); // les signaux négatifs comptent aussi
  return max > 0 ? Math.max(-1, v / max) : 0;
};

/**
 * Profil de goûts à partir de l'historique (vues, j'aime, commentaires).
 * @param {{post:{author, tags:string[], emotions:string[]}, ratio:number, completed?:boolean, watchMs?:number}[]} views
 * @param {{author, tags, emotions}[]} liked
 * @param {{author, tags, emotions}[]} commented
 */
function buildProfile({ views = [], liked = [], commented = [], following = [], notInterested = [], interests = {}, now = Date.now(), sessionStart = Infinity } = {}) {
  const authors = new Map(), tags = new Map(), emotions = new Map(), seen = new Map();
  const bump = (p, w) => {
    if (!p) return;
    const a = String(p.author);
    authors.set(a, (authors.get(a) || 0) + w);
    (p.tags || []).forEach((t) => tags.set(t, (tags.get(t) || 0) + w * 0.8));
    (p.emotions || []).forEach((e) => emotions.set(e, (emotions.get(e) || 0) + w * 0.7));
  };
  // Centres d'intérêt : une base de départ, vite dépassée par le comportement réel.
  (interests.topics || []).forEach((topic) => (TOPIC_TAGS[topic] || [topic]).forEach((t) => tags.set(t, (tags.get(t) || 0) + 0.6)));
  (interests.emotions || []).forEach((e) => emotions.set(e, (emotions.get(e) || 0) + 0.5));
  views.forEach((v) => {
    // « déjà vu » : seulement avant la session en cours (la pagination de la session reste stable)
    if (v.postId && (v.firstAt == null || v.firstAt < sessionStart)) seen.set(String(v.postId), Math.max(seen.get(String(v.postId)) || 0, v.ratio || 0));
    // Mémoire courte : poids qui décroît avec l'ancienneté, double pendant la session.
    const ageH = v.at ? Math.max(0, (now - v.at) / HOUR) : 0;
    const recency = (0.35 + 0.65 * Math.exp(-ageH / 48)) * (v.at && v.at >= sessionStart ? 2 : 1);
    // passé en moins de 2 s : signal négatif léger
    const skipped = (v.ratio || 0) < 0.15 && (v.watchMs || 0) < 2000;
    bump(v.post, recency * (skipped ? -0.4 : (v.ratio || 0) + (v.completed ? 0.5 : 0) + ((v.plays || 1) > 1 ? 0.4 : 0)));
  });
  liked.forEach((p) => bump(p, 2));
  commented.forEach((p) => bump(p, 3));
  // « Pas intéressé » : recul net de l'auteur et des hashtags concernés.
  notInterested.forEach((n) => {
    if (n.author) authors.set(String(n.author), (authors.get(String(n.author)) || 0) - 6);
    (n.tags || []).forEach((t) => tags.set(t, (tags.get(t) || 0) - 2));
  });
  const hidden = new Set(notInterested.map((n) => String(n.target)));
  const negAuthors = new Set(notInterested.filter((n) => n.author).map((n) => String(n.author)));
  return { authors, tags, emotions, seen, hidden, negAuthors, following: new Set(following.map(String)), depth: views.length + liked.length + commented.length };
}

/** Médiane de qualité parmi les publications sorties du public test. */
function poolMedian(posts) {
  const q = posts.filter((p) => (p.stats?.plays || 0) >= TEST_POOL).map(quality).sort((a, b) => a - b);
  return q.length ? q[Math.floor(q.length / 2)] : 0.2;
}

/**
 * Bassin de trafic : public test pour les nouveautés, puis promotion (ou recul) selon la rétention.
 * @returns {number} de -1 à 1
 */
function trafficPool(p, median, now) {
  const plays = p.stats?.plays || 0;
  const ageH = (now - new Date(p.createdAt).getTime()) / HOUR;
  if (plays < TEST_POOL) return ageH < 72 ? 1 : 0.3;
  return Math.max(-1, Math.min(1, (quality(p) - median) / Math.max(median, 0.05)));
}

function affinity(p, profile) {
  if (!profile) return 0;
  const a = norm(profile.authors, p.author);
  const t = Math.max(0, ...(p.tags || []).map((x) => norm(profile.tags, x)));
  const e = Math.max(0, ...(p.emotions || []).map((x) => norm(profile.emotions, x)));
  const f = profile.following.has(String(p.author)) ? 0.35 : 0;
  const neg = Math.min(0, a) + Math.min(0, ...(p.tags || []).map((x) => norm(profile.tags, x)));
  return Math.max(-1, Math.min(1, Math.max(0, a) * 0.45 + t * 0.3 + e * 0.2 + f + neg * 0.6));
}

/**
 * @param {{_id, author, createdAt, tags, emotions, stats}[]} posts
 * @param {ReturnType<buildProfile>} profile
 * @returns {string[]} identifiants dans l'ordre de présentation
 */
function rankPosts(posts, profile, { now = Date.now(), seed = "0", viewerId = null } = {}) {
  const median = poolMedian(posts);
  // Découverte plus large tant qu'on connaît mal la personne.
  const explore = profile && profile.depth < 15 ? W.explore * 2 : W.explore;
  const scored = posts.filter((p) => !profile?.hidden?.has(String(p._id))).map((p) => {
    const ageH = Math.max(0, (now - new Date(p.createdAt).getTime()) / HOUR);
    const fresh = Math.exp(-ageH / 72);
    const seenRatio = profile?.seen.get(String(p._id)) || 0;
    const seenPenalty = seenRatio >= 0.8 ? 0.85 : seenRatio > 0 ? 0.45 : 0;
    const own = viewerId && String(p.author) === String(viewerId) ? 0.5 : 0;
    const muted = profile?.negAuthors?.has(String(p.author)) ? 0.7 : 0; // auteur marqué « Pas intéressé »
    const score =
      (W.fresh * fresh + W.quality * quality(p) + W.affinity * affinity(p, profile) + explore * seeded(`${p._id}:${seed}`) + W.pool * trafficPool(p, median, now)) *
      (1 - seenPenalty) *
      (1 - own) *
      (1 - muted);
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

module.exports = { rankPosts, buildProfile, quality, affinity, seeded, trafficPool, poolMedian, TOPIC_TAGS };
