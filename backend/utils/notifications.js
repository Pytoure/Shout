// backend/utils/notifications.js
const admin = require("../config/firebase");

const sendNotification = async (token, title, body) => {
  const message = {
    notification: { title, body },
    token,
  };

  try {
    const response = await admin.messaging().send(message);
    console.log("Notification envoyée :", response);
  } catch (error) {
    console.error("Erreur envoi notification :", error);
  }
};

module.exports = { sendNotification };
