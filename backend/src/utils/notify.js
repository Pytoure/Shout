// Crée une notification, la pousse en temps réel et, si l'utilisateur est hors ligne, en push FCM.
const Notification = require("../models/Notification");
const User = require("../models/User");
const { admin, isPushEnabled } = require("../config/firebase");
const { emitToUser, isOnline } = require("../socket");

async function sendPush(userId, { title, body, link }) {
  if (!isPushEnabled()) return;
  const user = await User.findById(userId).select("+fcmTokens");
  const tokens = user?.fcmTokens || [];
  if (!tokens.length) return;

  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    webpush: { fcmOptions: { link: link || "/notifications" } },
    data: { link: link || "/notifications" },
  });

  // Nettoyage des jetons expirés.
  const invalid = res.responses
    .map((r, i) => (!r.success && /registration-token-not-registered|invalid-argument/.test(r.error?.code) ? tokens[i] : null))
    .filter(Boolean);
  if (invalid.length) await User.updateOne({ _id: userId }, { $pull: { fcmTokens: { $in: invalid } } });
}

/**
 * @param {object} p
 * @param {string} p.userId    destinataire
 * @param {object} [p.sender]  { id, username, avatar }
 * @param {string} p.type
 * @param {string} p.content
 * @param {string} [p.link]
 */
async function notify({ userId, sender, type, content, link }) {
  if (!userId || (sender && sender.id === userId.toString())) return null;
  try {
    const notif = await Notification.create({
      userId,
      senderId: sender?.id || null,
      type,
      content,
      link: link || null,
    });

    const payload = {
      _id: notif._id,
      type,
      content,
      link: notif.link,
      isRead: false,
      createdAt: notif.createdAt,
      senderId: sender ? { _id: sender.id, username: sender.username, avatar: sender.avatar } : null,
    };
    emitToUser(userId.toString(), "notification", payload);

    if (!isOnline(userId)) {
      sendPush(userId, { title: "Shout", body: content, link }).catch((err) =>
        console.error("❌ Push FCM:", err.message)
      );
    }
    return notif;
  } catch (err) {
    console.error("❌ notify:", err.message);
    return null;
  }
}

module.exports = { notify };
