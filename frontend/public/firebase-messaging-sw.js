/* eslint-disable no-undef, no-restricted-globals */
// Notifications push en arrière-plan (Firebase Cloud Messaging).
// Le serveur envoie des messages « data-only » : c'est ici qu'on affiche la notification.
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

// Configuration web Firebase : ces identifiants sont publics par nature.
firebase.initializeApp({
  apiKey: "AIzaSyAL_49ePsFhSvWbgq_kJuwMY0SHTgcFS48",
  authDomain: "shout-40db8.firebaseapp.com",
  projectId: "shout-40db8",
  storageBucket: "shout-40db8.appspot.com",
  messagingSenderId: "510513184215",
  appId: "1:510513184215:web:eb961f90fd1e77ced55f92",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const d = payload.data || {};
  const notif = payload.notification || {};
  return self.registration.showNotification(d.title || notif.title || "Shout", {
    body: d.body || notif.body || "",
    icon: d.icon || "/Shout192.png",
    badge: d.badge || "/icons/badge.png",
    // Même tag = la notification est remplacée au lieu de s'empiler (ex. « Awa et 3 autres… »).
    tag: d.tag || undefined,
    renotify: Boolean(d.tag && d.tag.startsWith("dm:")),
    data: { link: d.link || "/notifications" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link || "/notifications";
  const url = new URL(link, self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const existing = list.find((c) => c.url.startsWith(self.location.origin) && "focus" in c);
      if (existing) {
        existing.postMessage({ type: "shout:navigate", link });
        return existing.focus();
      }
      return clients.openWindow(url);
    })
  );
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
