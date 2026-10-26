// Envoi des notifications push (Firebase Cloud Messaging, Web Push).
// Messages « data-only » : c'est le service worker qui affiche la notification,
// ce qui évite les doublons et permet le regroupement (tag) et le lien d'ouverture.
const User = require("../models/User");
const { admin, isPushEnabled } = require("../config/firebase");
const { localNow, inRange } = require("./time");

const PUSH_PER_HOUR = 6;
const pushLog = new Map(); // userId -> horodatages des push récents

function underPushCap(userId, now = Date.now()) {
  const recent = (pushLog.get(userId) || []).filter((t) => now - t < 3600 * 1000);
  if (recent.length >= PUSH_PER_HOUR) return false;
  recent.push(now);
  pushLog.set(userId, recent);
  return true;
}

/** Construit le message FCM multicast (fonction pure, testable). */
function buildPushMessage(tokens, { title = "Shout", body, link = "/notifications", tag, urgent = false }) {
  const data = { title, body: String(body || "").slice(0, 240), link, tag: tag || link, icon: "/Shout192.png", badge: "/icons/badge.png" };
  return {
    tokens,
    data,
    webpush: {
      headers: { Urgency: urgent ? "high" : "normal", TTL: String(urgent ? 3600 : 24 * 3600) },
      data,
      fcmOptions: { link },
    },
  };
}

const INVALID_TOKEN = /registration-token-not-registered|invalid-registration-token|invalid-argument/;

/**
 * @param {object} user  - document avec fcmTokens, notificationPrefs, timezone
 * @param {object} p     - { title, body, link, tag, urgent, bypassQuiet }
 * @returns {Promise<{sent:number, skipped?:string}>}
 */
async function sendPushToUser(user, p) {
  if (!isPushEnabled()) return { sent: 0, skipped: "disabled" };
  const tokens = user?.fcmTokens || [];
  if (!tokens.length) return { sent: 0, skipped: "no_token" };
  const prefs = user.notificationPrefs || {};
  if (!p.bypassQuiet && inRange(localNow(user.timezone).minutes, prefs.quietStart, prefs.quietEnd)) {
    return { sent: 0, skipped: "quiet_hours" };
  }
  if (!p.bypassCap && !underPushCap(user._id.toString())) return { sent: 0, skipped: "rate_limited" };

  const res = await admin.messaging().sendEachForMulticast(buildPushMessage(tokens, p));
  const invalid = res.responses
    .map((r, i) => (!r.success && INVALID_TOKEN.test(r.error?.code || "") ? tokens[i] : null))
    .filter(Boolean);
  if (invalid.length) await User.updateOne({ _id: user._id }, { $pull: { fcmTokens: { $in: invalid } } });
  return { sent: res.successCount };
}

module.exports = { sendPushToUser, buildPushMessage, underPushCap };
