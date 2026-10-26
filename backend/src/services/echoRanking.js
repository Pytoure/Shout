// « Algorithme d'écho » : classement du fil « Pour toi ».
// Objectif : que chacun se sente entendu, pas maximiser le temps passé.
//  - Résonance : des émotions proches de la sienne (« tu n'es pas seul·e »).
//  - Besoin d'écho : les shouts récents sans réponse remontent, pour que personne ne crie dans le vide.
//  - Équilibre : une personne qui va mal n'est pas noyée sous des contenus lourds.
//  - Diversité : pas plusieurs shouts d'affilée du même auteur.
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
};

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

  const penalty = WEIGHTS.reportPenalty * (s.reportsCount || 0);
  const score = Object.values(parts).reduce((a, b) => a + b, 0) - penalty;

  // Raison affichée (« Pourquoi je vois ça ? ») : la contribution la plus forte, hors fraîcheur.
  const ranked = Object.entries(parts).filter(([k]) => k !== "recent").sort((a, b) => b[1] - a[1]);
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

    let idx = pool.findIndex(
      (s) => s.userId !== lastAuthor && !(isHeavy(s.emotion) && heavyCount >= maxHeavyInWindow)
    );
    if (idx === -1) idx = pool.findIndex((s) => s.userId !== lastAuthor);
    if (idx === -1) idx = 0;

    result.push(pool.splice(idx, 1)[0]);
  }

  return result.map((s) => ({ id: s._id.toString(), reason: s.reason, score: Math.round(s.score * 100) / 100 }));
}

module.exports = { rankShouts, scoreShout, WEIGHTS };
