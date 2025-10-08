// src/firebase.js
import { initializeApp } from "firebase/app";
import { getMessaging, getToken } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyAL_49ePsFhSvWbgq_kJuwMY0SHTgcFS48",
  authDomain: "shout-40db8.firebaseapp.com",
  projectId: "shout-40db8",
  storageBucket: "shout-40db8.appspot.com",
  messagingSenderId: "510513184215",
  appId: "1:510513184215:web:eb961f90fd1e77ced55f92",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

let messaging;
try {
  // ⚠ Messaging ne fonctionne que sur localhost HTTPS ou production HTTPS
  messaging = getMessaging(app);
} catch (err) {
  console.warn("⚠ Firebase Messaging non disponible dans ce contexte :", err.message);
  messaging = null;
}

// Fonction pour demander la permission et récupérer le token FCM
const requestPermissionAndGetToken = async () => {
  if (!messaging) return null;

  try {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      const token = await getToken(messaging, {
        vapidKey: "TA_VAPID_KEY_ICI", // remplace par ta clé VAPID
      });
      return token;
    } else {
      console.log("🚫 Permission de notification refusée.");
      return null;
    }
  } catch (error) {
    console.error("❌ Erreur récupération token FCM :", error);
    return null;
  }
};

export { messaging, requestPermissionAndGetToken };
export default app;