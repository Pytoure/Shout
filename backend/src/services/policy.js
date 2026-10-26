// Règles de sécurité de la messagerie directe.
const isMinor = (birthDate, now = Date.now()) =>
  Boolean(birthDate) && now - new Date(birthDate).getTime() < 18 * 365.25 * 24 * 3600 * 1000;

/**
 * Peut-on ouvrir une conversation avec quelqu'un ?
 * @param {object} p
 * @param {boolean} p.blocked        - blocage dans un sens ou dans l'autre
 * @param {boolean} p.iFollowThem
 * @param {boolean} p.theyFollowMe
 * @param {boolean} p.senderMinor
 * @param {boolean} p.recipientMinor
 * @param {"everyone"|"following"|"none"} p.recipientPolicy
 * @returns {{ allowed:boolean, status?:"active"|"request", reason?:string }}
 */
function canStartConversation(p) {
  if (p.blocked) return { allowed: false, reason: "blocked" };
  if (p.recipientPolicy === "none") return { allowed: false, reason: "closed" };
  const mutual = p.iFollowThem && p.theyFollowMe;
  // Protection des mineurs : uniquement entre abonnés mutuels.
  if ((p.senderMinor || p.recipientMinor) && !mutual) return { allowed: false, reason: "minor" };
  if (p.recipientPolicy === "following" && !p.theyFollowMe) return { allowed: false, reason: "following_only" };
  // Si le destinataire me suit, il a déjà exprimé un lien : pas besoin de demande.
  return { allowed: true, status: p.theyFollowMe ? "active" : "request" };
}

// Nombre de messages qu'on peut envoyer tant qu'une demande n'est pas acceptée.
const MAX_PENDING_REQUEST_MESSAGES = 3;

module.exports = { isMinor, canStartConversation, MAX_PENDING_REQUEST_MESSAGES };
