// Notifications push (Firebase Cloud Messaging, Web Push).
// La configuration web Firebase est publique ; seule la clé VAPID doit être fournie par l'environnement.
import { usersApi } from "./api";

const config = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "AIzaSyAL_49ePsFhSvWbgq_kJuwMY0SHTgcFS48",
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || "shout-40db8.firebaseapp.com",
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || "shout-40db8",
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || "shout-40db8.appspot.com",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || "510513184215",
  appId: process.env.REACT_APP_FIREBASE_APP_ID || "1:510513184215:web:eb961f90fd1e77ced55f92",
};
const vapidKey = process.env.REACT_APP_FIREBASE_VAPID_KEY;
// Portée dédiée : ne doit pas entrer en conflit avec le service worker hors ligne (portée « / »).
const SW_URL = "/firebase-messaging-sw.js";
const SW_SCOPE = "/firebase-cloud-messaging-push-scope";
const TOKEN_KEY = "fcmToken";

export const isPushConfigured = () => Boolean(vapidKey);

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

/**
 * État du push sur cet appareil.
 * @returns {"ok"|"granted"|"denied"|"ios_install"|"unsupported"|"not_configured"}
 */
export function pushStatus() {
  if (!isPushConfigured()) return "not_configured";
  // Sur iPhone/iPad, le Web Push n'existe que pour l'app ajoutée à l'écran d'accueil (iOS 16.4+).
  if (isIOS() && !isStandalone()) return "ios_install";
  if (!("serviceWorker" in navigator) || typeof Notification === "undefined" || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted") return "granted";
  return "ok";
}

let messagingPromise = null;
async function getMessagingInstance() {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const [{ initializeApp, getApps }, messagingMod] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
      if (!(await messagingMod.isSupported())) return null;
      const app = getApps()[0] || initializeApp(config);
      return { messaging: messagingMod.getMessaging(app), mod: messagingMod };
    })().catch(() => null);
  }
  return messagingPromise;
}

async function registerToken() {
  const instance = await getMessagingInstance();
  if (!instance) return null;
  const registration = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  const token = await instance.mod.getToken(instance.messaging, { vapidKey, serviceWorkerRegistration: registration });
  if (token && token !== localStorage.getItem(TOKEN_KEY)) {
    await usersApi.registerFcmToken(token);
    localStorage.setItem(TOKEN_KEY, token);
  } else if (token) {
    usersApi.registerFcmToken(token).catch(() => {});
  }
  return token;
}

/** Demande la permission (doit suivre un geste de l'utilisateur) et enregistre l'appareil. */
export async function enablePush() {
  const status = pushStatus();
  if (!["ok", "granted"].includes(status)) return null;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;
    return await registerToken();
  } catch (err) {
    console.warn("Push indisponible :", err.message);
    return null;
  }
}

/** Au démarrage : renouvelle silencieusement le jeton si la permission est déjà accordée. */
export async function resumePush() {
  if (pushStatus() !== "granted") return null;
  try {
    return await registerToken();
  } catch {
    return null;
  }
}

/** Déconnexion : l'appareil ne doit plus recevoir les notifications de ce compte. */
export async function disablePush() {
  try {
    const instance = await getMessagingInstance();
    if (instance && localStorage.getItem(TOKEN_KEY)) await instance.mod.deleteToken(instance.messaging);
  } catch {
    /* ignoré */
  }
  localStorage.removeItem(TOKEN_KEY);
}

export async function sendTestPush() {
  return usersApi.testPush();
}
