// Règles des Cercles (fonctions pures, testées).
const { isMinor } = require("./policy");

const MAX_ACTIVE_CREATED = 3; // cercles actifs créés par une même personne
const INACTIVE_ARCHIVE_MS = 24 * 3600 * 1000; // archivage après 24 h sans message

const audienceOf = (birthDate, now = Date.now()) => (isMinor(birthDate, now) ? "minor" : "adult");
const sameId = (a, b) => String(a?._id || a) === String(b?._id || b);
const memberOf = (circle, userId) => (circle.members || []).find((m) => sameId(m.user, userId)) || null;
const isHost = (circle, userId) => memberOf(circle, userId)?.role === "host";
const isMuted = (member, now = new Date()) => Boolean(member?.mutedUntil && new Date(member.mutedUntil) > now);

/** Peut-on rejoindre ce cercle ? { ok } ou { ok:false, reason } */
function canJoin(circle, { userId, audience }) {
  if (!circle || circle.status !== "active" || circle.hidden) return { ok: false, reason: "closed" };
  if (circle.audience !== audience) return { ok: false, reason: "audience" };
  if ((circle.banned || []).some((b) => sameId(b, userId))) return { ok: false, reason: "banned" };
  if (memberOf(circle, userId)) return { ok: true, already: true };
  if ((circle.members || []).length >= (circle.maxMembers || 50)) return { ok: false, reason: "full" };
  return { ok: true };
}

/** Qui hérite du rôle d'hôte quand l'hôte part : le membre le plus ancien. */
function nextHost(members, leavingId) {
  return (
    members
      .filter((m) => !sameId(m.user, leavingId))
      .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt))[0] || null
  );
}

module.exports = { MAX_ACTIVE_CREATED, INACTIVE_ARCHIVE_MS, audienceOf, memberOf, isHost, isMuted, canJoin, nextHost, sameId };
