// Notifications push Firebase (optionnelles) : actives seulement si la configuration est fournie.
import { usersApi } from "./api";

const config = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};
const vapidKey = process.env.REACT_APP_FIREBASE_VAPID_KEY;

export const isPushConfigured = () => Boolean(config.apiKey && config.messagingSenderId && vapidKey);

let messagingPromise = null;

async function getMessagingInstance() {
  if (!isPushConfigured() || !("serviceWorker" in navigator)) return null;
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const [{ initializeApp, getApps }, messagingMod] = await Promise.all([
        import("firebase/app"),
        import("firebase/messaging"),
      ]);
      if (!(await messagingMod.isSupported())) return null;
      const app = getApps()[0] || initializeApp(config);
      return { messaging: messagingMod.getMessaging(app), mod: messagingMod };
    })().catch(() => null);
  }
  return messagingPromise;
}

/** Demande la permission et enregistre le jeton FCM côté serveur. Retourne le jeton ou null. */
export async function enablePush() {
  try {
    const instance = await getMessagingInstance();
    if (!instance) return null;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const token = await instance.mod.getToken(instance.messaging, { vapidKey, serviceWorkerRegistration: registration });
    if (token) {
      await usersApi.registerFcmToken(token);
      localStorage.setItem("fcmToken", token);
    }
    return token;
  } catch (err) {
    console.warn("Push indisponible :", err.message);
    return null;
  }
}

/** Reprend l'enregistrement en silence si la permission est déjà accordée. */
export async function resumePush() {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return null;
  return enablePush();
}
