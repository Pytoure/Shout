// Réaction optimiste sur une photo ou vidéo (une seule réaction par personne ; re-cliquer la retire).
export function applyPostReaction(post, type) {
  const prev = post.myReaction;
  const next = prev === type ? null : type;
  const counts = { ...post.reactionCounts };
  if (prev) counts[prev] = Math.max(0, (counts[prev] || 1) - 1);
  if (next) counts[next] = (counts[next] || 0) + 1;
  return { ...post, myReaction: next, reactionCounts: counts };
}
