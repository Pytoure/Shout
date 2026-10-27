// Sessions de fil : ce qui a déjà été servi pendant une session de défilement.
// Chaque nouvelle page est reclassée avec les signaux les plus récents (ce que la personne vient
// de regarder, d'aimer, de passer) au lieu de suivre un ordre figé au premier chargement :
// le fil s'adapte en temps réel, sans jamais répéter un contenu dans la même session.
const TTL = 3 * 3600 * 1000;
const MAX_SESSIONS = 5000;
const sessions = new Map();

const keyOf = (scope, userId, seed) => `${scope}:${userId || "anon"}:${seed}`;

function prune() {
  const now = Date.now();
  for (const [k, s] of sessions) if (now - s.touched > TTL) sessions.delete(k);
  while (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
}

/**
 * @returns {{ served: Set<string>, startedAt: number } | null} null si la session est inconnue
 *   (serveur redémarré, session expirée) : l'appelant revient alors à une pagination simple.
 */
function getSession(scope, userId, seed, { create = false } = {}) {
  const k = keyOf(scope, userId, seed);
  let s = sessions.get(k);
  if (!s && create) {
    s = { served: new Set(), startedAt: Date.now(), touched: Date.now() };
    sessions.set(k, s);
    if (sessions.size > MAX_SESSIONS) prune();
  }
  if (s) s.touched = Date.now();
  return s || null;
}

/** Prend les `size` premiers identifiants non encore servis et les marque comme servis. */
function takePage(session, rankedIds, size) {
  const page = [];
  for (const id of rankedIds) {
    if (page.length >= size) break;
    if (!session.served.has(id)) page.push(id);
  }
  page.forEach((id) => session.served.add(id));
  return { ids: page, hasMore: rankedIds.some((id) => !session.served.has(id)) };
}

setInterval(prune, 10 * 60 * 1000).unref?.();

module.exports = { getSession, takePage };
