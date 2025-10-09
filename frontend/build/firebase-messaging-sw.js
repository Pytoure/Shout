// public/firebase-messaging-sw.js
importScripts("https://www.gstatic.com/firebasejs/10.3.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.3.0/firebase-messaging-compat.js");

// --- Configuration Firebase ---
firebase.initializeApp({
  apiKey: "AIzaSyAL_49ePsFhSvWbgq_kJuwMY0SHTgcFS48",
  authDomain: "shout-40db8.firebaseapp.com",
  projectId: "shout-40db8",
  storageBucket: "shout-40db8.appspot.com",
  messagingSenderId: "510513184215",
  appId: "1:510513184215:web:eb961f90fd1e77ced55f92",
});

const messaging = firebase.messaging();

// --- Gestion des notifications en arrière-plan ---
messaging.onBackgroundMessage((payload) => {
  console.log("[firebase-messaging-sw.js] Notification reçue :", payload);
  const { title, body } = payload.notification || {};
  self.registration.showNotification(title, {
    body,
    icon: "/favicon.ico",
  });
});
