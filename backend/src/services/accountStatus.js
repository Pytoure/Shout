// État d'un compte (fonctions pures, testées) : suspension, bannissement, rôles d'équipe.

const STAFF = ["moderator", "admin"];
const isStaff = (role) => STAFF.includes(role);

/** Renvoie null si le compte peut utiliser Shout, sinon { status, until, reason }. */
function accountBlock(user, now = new Date()) {
  if (!user) return null;
  if (user.status === "banned") return { status: "banned", until: null, reason: user.suspendReason || "" };
  if (user.status === "suspended" && user.suspendedUntil && new Date(user.suspendedUntil) > now) {
    return { status: "suspended", until: user.suspendedUntil, reason: user.suspendReason || "" };
  }
  return null;
}

/** Message lisible (traduit ensuite par le middleware de langue). */
function blockMessage(block) {
  if (!block) return null;
  return block.status === "banned" ? "Ce compte a été désactivé" : "Ton compte est temporairement suspendu";
}

/**
 * Peut-on agir sur ce compte ? Personne ne s'auto-sanctionne ; un modérateur
 * n'agit que sur des comptes non membres de l'équipe ; seul un admin agit sur l'équipe.
 */
function canModerate(actor, target) {
  if (!actor || !target) return false;
  if (String(actor.id || actor._id) === String(target._id || target.id)) return false;
  if (actor.role === "admin") return true;
  return actor.role === "moderator" && !isStaff(target.role);
}

/** Identifiants promus automatiquement admin (variable ADMIN_EMAILS, séparés par des virgules). */
function bootstrapAdmins(env = process.env) {
  return (env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, "").trim().toLowerCase())
    .filter(Boolean);
}

module.exports = { STAFF, isStaff, accountBlock, blockMessage, canModerate, bootstrapAdmins };
