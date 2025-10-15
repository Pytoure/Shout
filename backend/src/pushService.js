// backend/src/pushService.js
const admin = require("firebase-admin");
const Notification = require("../models/Notification");

// ⚠️ Assure-toi que Firebase Admin est initialisé dans src/firebase.js avec ton serviceAccountKey
// Exemple :
// const serviceAccount = require("./config/serviceAccountKey.json");
// admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

/**
 * 🔹 Envoie une notification push à un token FCM
 * @param {string} token - Le token FCM du destinataire
 * @param {object} payload - Payload FCM (title, body, data, etc.)
 */
async function sendPushToToken(token, payload) {
  if (!token) return;

  try {
    await admin.messaging().send({
      token,
      ...payload,
    });
  } catch (err) {
    console.error("❌ FCM error:", err);
    throw err;
  }
}

module.exports = { sendPushToToken };
