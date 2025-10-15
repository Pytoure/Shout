// firebase-messaging-sw.js
importScripts("https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/9.22.0/firebase-messaging-compat.js");

// Initialisation Firebase
firebase.initializeApp({
  apiKey: "REACT_APP_FIREBASE_API_KEY",
  authDomain: "REACT_APP_FIREBASE_AUTH_DOMAIN",
  projectId: "REACT_APP_FIREBASE_PROJECT_ID",
  storageBucket: "REACT_APP_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "REACT_APP_FIREBASE_MESSAGING_SENDER_ID",
  appId: "REACT_APP_FIREBASE_APP_ID",
});

const messaging = firebase.messaging();

// Gestion des notifications en arrière-plan
messaging.onBackgroundMessage((payload) => {
  console.log("Notification en arrière-plan :", payload);

  const notificationTitle = payload.notification?.title || "Nouvelle notification";
  const notificationOptions = {
    body: payload.notification?.body || "",
    icon: "/icons/notification.png",
    badge: "/icons/badge.png",
    data: payload.notification?.click_action || "/notifications",
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Optional: clic sur notification en arrière-plan
self.addEventListener("notificationclick", function(event) {
  event.notification.close();
  const clickAction = event.notification.data || "/notifications";
  event.waitUntil(clients.openWindow(clickAction));
});
