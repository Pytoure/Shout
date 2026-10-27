// Notifications : enregistrement (avec regroupement), temps réel et push FCM respectueux.
//  - préférences par type, heures calmes dans le fuseau de l'utilisateur,
//  - plafond de push par heure, aucun push si l'utilisateur est déjà dans l'app.
const Notification = require("../models/Notification");
const User = require("../models/User");
const { emitToUser, isActive } = require("../socket");
const { notificationText } = require("../services/notificationText");
const { sendPushToUser } = require("../services/push");

const PREF_BY_TYPE = { reaction: "reactions", comment: "comments", reply: "comments", follow: "follows", message: "messages", checkin: "checkin", milestone: "reactions" };
const GROUP_WINDOW_MS = 24 * 3600 * 1000;

const loadRecipient = (userId) =>
  User.findById(userId).select("+fcmTokens notificationPrefs timezone language blocked");

/**
 * @param {object} p
 * @param {string} p.userId    destinataire
 * @param {object} [p.sender]  { id, username, avatar }
 * @param {string} p.type      reaction | comment | follow | checkin | system
 * @param {object} [p.data]    données d'affichage (preview, anonymous…)
 * @param {string} [p.link]
 * @param {string} [p.groupKey] regroupe les notifications non lues de même clé
 */
async function notify({ userId, sender, type, data = {}, link, groupKey }) {
  if (!userId) return null;
  const to = userId.toString();
  if (sender && sender.id === to) return null;

  try {
    const recipient = await loadRecipient(to);
    if (!recipient) return null;
    if (sender && (recipient.blocked || []).some((b) => b.toString() === sender.id)) return null;
    const prefKey = PREF_BY_TYPE[type];
    if (prefKey && recipient.notificationPrefs?.[prefKey] === false) return null;

    const fullData = { ...data, actorName: sender?.username, actorAvatar: sender?.avatar };
    let notif = null;

    if (groupKey) {
      notif = await Notification.findOne({
        userId: to,
        groupKey,
        isRead: false,
        updatedAt: { $gte: new Date(Date.now() - GROUP_WINDOW_MS) },
      });
    }

    if (notif) {
      const alreadyActor = sender && notif.actors.some((a) => a.toString() === sender.id);
      if (!alreadyActor) {
        if (sender) notif.actors.push(sender.id);
        notif.count = notif.actors.length || notif.count + 1;
      }
      notif.senderId = sender?.id || notif.senderId;
      notif.data = fullData;
      notif.content = notificationText("fr", type, fullData, notif.count);
      await notif.save();
    } else {
      notif = await Notification.create({
        userId: to,
        senderId: sender?.id || null,
        type,
        data: fullData,
        groupKey: groupKey || null,
        actors: sender ? [sender.id] : [],
        content: notificationText("fr", type, fullData, 1),
        link: link || null,
      });
    }

    const payload = {
      _id: notif._id,
      type,
      data: notif.data,
      count: notif.count,
      content: notif.content,
      link: notif.link,
      isRead: false,
      createdAt: notif.updatedAt || notif.createdAt,
      senderId: sender && !data.anonymous ? { _id: sender.id, username: sender.username, avatar: sender.avatar } : null,
    };
    emitToUser(to, "notification", payload);

    // Push seulement si l'app n'est pas ouverte au premier plan (onglet fermé, en arrière-plan, téléphone verrouillé).
    if (!isActive(to)) {
      sendPushToUser(recipient, {
        body: notificationText(recipient.language, type, notif.data, notif.count),
        link: link || "/notifications",
        tag: groupKey || `${type}:${notif._id}`,
        bypassQuiet: type === "checkin" || type === "system",
      }).catch((err) => console.error("❌ Push FCM:", err.message));
    }
    return notif;
  } catch (err) {
    console.error("❌ notify:", err.message);
    return null;
  }
}

/** Push d'un message privé (pas d'entrée dans la liste des notifications : la messagerie a son propre badge). */
async function pushDirectMessage(recipientId, sender, conversationId, preview = "") {
  const to = recipientId.toString();
  if (isActive(to)) return;
  const recipient = await loadRecipient(to);
  if (!recipient || recipient.notificationPrefs?.messages === false) return;
  if ((recipient.blocked || []).some((b) => b.toString() === sender._id?.toString())) return;
  sendPushToUser(recipient, {
    title: sender.username,
    body: preview || notificationText(recipient.language, "message", { actorName: sender.username }),
    link: `/messages/${conversationId}`,
    tag: `dm:${conversationId}`,
    urgent: true,
  }).catch((err) => console.error("❌ Push FCM:", err.message));
}

module.exports = { notify, pushDirectMessage };
