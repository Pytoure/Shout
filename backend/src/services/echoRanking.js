// « Algorithme d'écho » : classement du fil « Pour toi » des shouts (façon X).
//  - Prédiction d'engagement : probabilité qu'un shout fasse réagir ou répondre, d'après ceux qui l'ont vu.
//  - Personnalisation : auteurs avec qui on interagit, émotions qui nous retiennent, centres d'intérêt,
//    signaux négatifs (« Pas intéressé », shouts survolés sans être lus).
//  - Tendance : les shouts qui décollent maintenant remontent vite.
//  - Fraîcheur et « déjà vu » : le fil donne toujours l'impression d'être neuf.
//  - Résonance et besoin d'écho : des émotions proches de la sienne, et personne ne crie dans le vide.
//  - Équilibre : une personne qui va mal n'est pas noyée sous des contenus lourds (le fil s'allège).
//  - Diversité : ni le même auteur ni la même émotion en rafale.
const { scoreOf, isHeavy } = require("./emotions");

const HOUR = 3600 * 1000;
const WEIGHTS = {
  recencyHalfLifeHours: 18,
  sameEmotion: 1.2,
  sameValence: 0.5,
  unanswered: 1.6,
  fewEchoes: 0.6,
  following: 1.0,
  engagement: 0.35,
  reportPenalty: 1.5,
  // Personnalisation (actifs quand un profil est fourni)
  affinity: 1.4,
  taste: 0.8,
  interest: 0.4,
  predicted: 2.0,
  trending: 0.6,
  explore: 0.35,
  uplift: 0.5,
  notInterestedAuthor: 2.5,
  notInterestedEmotion: 0.5,
  seenFactor: 0.3,
};

/** Pseudo-aléatoire stable (même graine → même tirage). */
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

const norm = (map, key) => {
  if (!map || key == null || !map.size) return 0;
  const v = map.get(String(key)) || 0;
  const max = Math.max(...[...map.values()].map(Math.abs)); // les signaux négatifs comptent aussi
  return max > 0 ? Math.max(-1, Math.min(1, v / max)) : 0;
};

/**
 * Profil de goûts d'une personne pour les shouts.
 * @param {object} p
 * @param {{userId?:string, emotion:string}[]} p.reacted  shouts auxquels elle a réagi
 * @param {{userId?:string, emotion:string}[]} p.echoed   shouts auxquels elle a répondu
 * @param {{shoutId:string, userId?:string, emotion:string, dwellMs:number, opened?:boolean, at?:number}[]} p.views
 * @param {{userId?:string, emotion?:string}[]} p.notInterested
 * @param {string[]} p.interests  émotions choisies au démarrage
 * @param {number} [p.sessionStart] les vues postérieures ne comptent pas comme « déjà vu » (pagination stable)
 */
function buildShoutProfile({ reacted = [], echoed = [], views = [], notInterested = [], interests = [], sessionStart = Infinity } = {}) {
  const authors = new Map(), emotions = new Map(), seen = new Map();
  const bump = (s, w) => {
    if (!s) return;
    if (s.userId) authors.set(String(s.userId), (authors.get(String(s.userId)) || 0) + w);
    if (s.emotion) emotions.set(s.emotion, (emotions.get(s.emotion) || 0) + w * 0.6);
  };
  views.forEach((v) => {
    if (v.shoutId && (v.at == null || v.at < sessionStart)) seen.set(String(v.shoutId), v.dwellMs || 0);
    // Lu (≥ 4 s ou ouvert) : intérêt ; survolé (< 0,8 s) : léger désintérêt.
    const w = v.opened ? 1.5 : v.dwellMs >= 4000 ? 0.8 : v.dwellMs < 800 ? -0.15 : 0.2;
    bump(v, w);
  });
  reacted.forEach((s) => bump(s, 2));
  echoed.forEach((s) => bump(s, 3));
  const negAuthors = new Set(notInterested.filter((n) => n.userId).map((n) => String(n.userId)));
  const negEmotions = new Map();
  notInterested.forEach((n) => n.emotion && negEmotions.set(n.emotion, (negEmotions.get(n.emotion) || 0) + 1));
  return { authors, emotions, seen, negAuthors, negEmotions, interests: new Set(interests), depth: views.length + reacted.length + echoed.length };
}

/**
 * @param {object} s - { _id, userId, emotion, createdAt, reactionCount, commentsCount, reportsCount }
 * @param {object} ctx - { viewerId, viewerEmotion, following:Set<string>, now }
 * @returns {{ score:number, reason:string }}
 */
function scoreShout(s, ctx) {
  const ageHours = Math.max(0, (ctx.now - new Date(s.createdAt).getTime()) / HOUR);
  const recency = Math.pow(0.5, ageHours / WEIGHTS.recencyHalfLifeHours);
  const echoes = (s.reactionCount || 0) + (s.commentsCount || 0);
  const isOwn = s.userId === ctx.viewerId;

  const parts = { recent: recency * 2 };

  if (ctx.viewerEmotion) {
    if (s.emotion === ctx.viewerEmotion) parts.resonance = WEIGHTS.sameEmotion;
    else if (Math.sign(scoreOf(s.emotion)) === Math.sign(scoreOf(ctx.viewerEmotion)) && scoreOf(s.emotion) !== 0) {
      parts.resonance = WEIGHTS.sameValence;
    }
  }
  if (!isOwn && ageHours < 48) {
    if (echoes === 0) parts.unanswered = WEIGHTS.unanswered * (ageHours < 24 ? 1 : 0.5);
    else if (echoes < 3) parts.unanswered = WEIGHTS.fewEchoes;
  }
  if (ctx.following?.has(s.userId)) parts.following = WEIGHTS.following;
  parts.popular = WEIGHTS.engagement * Math.log1p((s.commentsCount || 0) * 2 + (s.reactionCount || 0));

  let penalty = WEIGHTS.reportPenalty * (s.reportsCount || 0);
  let factor = 1;
  const p = ctx.profile;
  if (p) {
    const anonymous = String(s.userId).startsWith("anon:");
    if (!anonymous && !isOwn) parts.affinity = WEIGHTS.affinity * Math.max(0, norm(p.authors, s.userId));
    parts.taste = WEIGHTS.taste * norm(p.emotions, s.emotion) + (p.interests.has(s.emotion) ? WEIGHTS.interest : 0);
    // Probabilité d'engagement estimée (lissée : peu de vues → prudence).
    const engaged = (s.reactionCount || 0) + 2 * (s.commentsCount || 0) + 1;
    parts.predicted = WEIGHTS.predicted * Math.min(1, engaged / ((s.views || 0) + 6));
    // Vitesse : engagement par heure depuis la publication.
    parts.trending = WEIGHTS.trending * Math.log1p(((s.reactionCount || 0) + 2 * (s.commentsCount || 0)) / (ageHours + 2));
    // Découverte : plus forte quand on connaît encore mal la personne.
    parts.explore = WEIGHTS.explore * (p.depth < 20 ? 1.6 : 1) * seeded(`${s._id}:${ctx.seed || "0"}`);
    // Quelqu'un qui va mal : on allège le fil avec des émotions plus douces.
    if (ctx.viewerEmotion && scoreOf(ctx.viewerEmotion) <= -1 && scoreOf(s.emotion) > 0) parts.uplift = WEIGHTS.uplift;
    if (!anonymous && p.negAuthors.has(String(s.userId))) penalty += WEIGHTS.notInterestedAuthor;
    penalty += WEIGHTS.notInterestedEmotion * Math.min(3, p.negEmotions.get(s.emotion) || 0);
    if (p.seen.has(String(s._id))) factor = WEIGHTS.seenFactor;
  }
  const score = (Object.values(parts).reduce((a, b) => a + b, 0) - penalty) * factor;

  // Raison affichée (« Pourquoi je vois ça ? ») : la contribution la plus forte, hors fraîcheur.
  const ranked = Object.entries(parts).filter(([k]) => !["recent", "explore", "predicted", "uplift"].includes(k)).sort((a, b) => b[1] - a[1]);
  const reason = ranked[0] && ranked[0][1] >= 0.5 ? ranked[0][0] : "recent";
  return { score, reason };
}

/**
 * Classe des shouts candidats puis applique les contraintes d'équilibre et de diversité.
 * @returns {Array<{ id:string, reason:string, score:number }>}
 */
function rankShouts(candidates, ctx) {
  const scored = candidates
    .map((s) => ({ ...s, ...scoreShout(s, ctx) }))
    .sort((a, b) => b.score - a.score);

  const viewerStruggling = ctx.viewerEmotion && scoreOf(ctx.viewerEmotion) <= -1;
  const maxHeavyInWindow = viewerStruggling ? 2 : 3; // sur une fenêtre de 4 éléments
  const result = [];
  const pool = [...scored];

  while (pool.length) {
    const recent = result.slice(-4);
    const heavyCount = recent.filter((r) => isHeavy(r.emotion)).length;
    const lastAuthor = result[result.length - 1]?.userId;
    const lastTwo = result.slice(-2).map((r) => r.emotion);
    const emotionRun = lastTwo.length === 2 && lastTwo[0] === lastTwo[1] ? lastTwo[0] : null;

    let idx = pool.findIndex(
      (s) => s.userId !== lastAuthor && s.emotion !== emotionRun && !(isHeavy(s.emotion) && heavyCount >= maxHeavyInWindow)
    );
    if (idx === -1) idx = pool.findIndex((s) => s.userId !== lastAuthor && !(isHeavy(s.emotion) && heavyCount >= maxHeavyInWindow));
    if (idx === -1) idx = pool.findIndex((s) => s.userId !== lastAuthor);
    if (idx === -1) idx = 0;

    result.push(pool.splice(idx, 1)[0]);
  }

  return result.map((s) => ({ id: s._id.toString(), reason: s.reason, score: Math.round(s.score * 100) / 100 }));
}

module.exports = { rankShouts, scoreShout, buildShoutProfile, seeded, WEIGHTS };
