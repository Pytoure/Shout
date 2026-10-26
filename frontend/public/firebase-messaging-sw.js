/* eslint-disable no-undef, no-restricted-globals */
// Notifications push en arrière-plan (Firebase Cloud Messaging).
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
  const { title = "Shout", body = "" } = payload.notification || {};
  self.registration.showNotification(title, {
    body,
    icon: "/Shout192.png",
    badge: "/icons/badge.png",
    data: { link: payload.data?.link || "/notifications" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link || "/notifications";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => "focus" in c);
      if (open) {
        open.navigate(link);
        return open.focus();
      }
      return clients.openWindow(link);
    })
  );
});
