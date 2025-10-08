// src/services/fcm.js
import { messaging } from "../firebase";
import { getToken } from "firebase/messaging";

export const requestPermissionAndGetToken = async () => {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      console.log("Permission de notification refusée !");
      return null;
    }

    const token = await getToken(messaging, {
      vapidKey: "TA_CLE_VAPID_ICI" // Remplace par ta clé VAPID Firebase
    });
    console.log("Token FCM obtenu :", token);
    return token;
  } catch (err) {
    console.error("Erreur lors de la récupération du token FCM :", err);
    return null;
  }
};
