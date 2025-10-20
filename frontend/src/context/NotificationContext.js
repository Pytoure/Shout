// src/context/NotificationContext.js
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useSocket } from "./SocketContext";
import { getPendingRequests, markNotificationRead } from "../services/api";

// Firebase
import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

// --- Config Firebase ---
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const firebaseApp = initializeApp(firebaseConfig);
const messaging = getMessaging(firebaseApp);

const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const socketContext = useSocket();
  const socket = socketContext?.socket;
  const [list, setList] = useState([]);
  const token = localStorage.getItem("token");

  // --- Marquer comme lu ---
  const markNotificationReadAndLocal = useCallback(async (id) => {
    try {
      if (!token) return;
      await markNotificationRead(id, token);
      setList((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error("Erreur marquer notification lu:", err);
    }
  }, [token]);

  // --- Gestion affichage et son ---
  const showPushNotification = useCallback((notif) => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission();
      return;
    }
    if (Notification.permission !== "granted") return;

    let title = "";
    let icon = "/icons/notification.png";
    let sound = "/sounds/notification_default.mp3";

    // 🔹 Attribution des icônes et sons selon le type
    switch (notif.type) {
      case "pair_request":
        title = notif.sender?.username
          ? `${notif.sender.username} veut se connecter`
          : "Nouvelle demande de pair";
        icon = "/icons/message.png"; // on peut mettre ton logo ici si tu veux
        sound = "/sounds/message.mp3";
        break;

      case "message":
        title = notif.sender?.username || "Nouveau message";
        icon = "/icons/message.png";
        sound = "/sounds/message.mp3";
        break;

      case "shout":
        title = notif.sender?.username || "Nouveau shout";
        icon = "/icons/message.png";
        sound = "/sounds/message.mp3";
        break;

      default:
        title = notif.sender || "Nouvelle notification";
        icon = "/icons/message.png";
        sound = "/sounds/message.mp3";
        break;
    }

    // --- Notification visuelle ---
    const options = {
      body: notif.content,
      icon,
      badge: "/icons/badge.png",
      data: notif.payload?.link || "/notifications",
    };

    const notification = new Notification(title, options);

    // --- Lecture du son avec gestion d’erreur ---
    const audio = new Audio(sound);
    audio.volume = 0.7;
    audio
      .play()
      .then(() => console.log("🔔 Son de notification joué :", sound))
      .catch((err) => console.warn("⚠️ Impossible de jouer le son :", err.message));

    // --- Clic sur la notification ---
    notification.onclick = (e) => {
      e.preventDefault();
      window.focus();
      if (notification.data) window.location.href = notification.data;
      markNotificationReadAndLocal(notif._id);
      notification.close();
    };
  }, [markNotificationReadAndLocal]);

  // --- Ajouter notification localement ---
  const addNotification = useCallback((notif) => {
    setList((prev) => {
      if (prev.some((n) => n._id === notif._id)) return prev;
      showPushNotification(notif);
      return [notif, ...prev];
    });
  }, [showPushNotification]);

  // --- Chargement initial ---
  const fetchInitialNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const pending = await getPendingRequests(token);
      if (Array.isArray(pending?.requests) && pending.requests.length > 0) {
        const notifs = pending.requests.map((req) => ({
          _id: req._id,
          type: "pair_request",
          sender: req.sender,
          content: "Nouvelle demande de pair",
          payload: { link: "/notifications" },
          isRead: false,
        }));
        setList(notifs);
      }
    } catch (err) {
      console.error("fetchInitialNotifications error:", err);
    }
  }, [token]);

  // --- Événements socket ---
  useEffect(() => {
    if (!socket) return;
    fetchInitialNotifications();

    const handleNewNotification = (payload, type) => {
      const id = payload._id || payload.messageId || `${type}-${Date.now()}`;
      const notif = {
        _id: id,
        type,
        sender: payload.sender || payload.notification?.title || "Système",
        content: payload.text || payload.content || payload.notification?.body || "",
        payload: payload.link
          ? { link: payload.link }
          : payload.notification?.click_action
          ? { link: payload.notification.click_action }
          : {},
        isRead: false,
      };
      addNotification(notif);
    };

    socket.on("newPairRequest", (payload) => handleNewNotification(payload, "pair_request"));
    socket.on("newMessage", (payload) => handleNewNotification(payload, "message"));
    socket.on("newShout", (payload) => handleNewNotification(payload, "shout"));

    return () => {
      socket.off("newPairRequest");
      socket.off("newMessage");
      socket.off("newShout");
    };
  }, [socket, fetchInitialNotifications, addNotification]);

  // --- Firebase Cloud Messaging ---
  useEffect(() => {
    if (!token) return;

    getToken(messaging, { vapidKey: process.env.REACT_APP_FIREBASE_VAPID_KEY })
      .then((currentToken) => {
        if (currentToken) console.log("📲 FCM Token:", currentToken);
        else console.log("⚠️ Pas de token FCM disponible");
      })
      .catch((err) => console.error("Erreur récupération FCM token:", err));

    const unsubscribe = onMessage(messaging, (payload) => {
      const notif = {
        _id: payload?.messageId || Date.now().toString(),
        type: "fcm",
        sender: payload?.notification?.title || "Notification",
        content: payload?.notification?.body || "",
        payload: payload?.notification?.click_action
          ? { link: payload.notification.click_action }
          : {},
        isRead: false,
      };
      addNotification(notif);
    });

    return () => unsubscribe();
  }, [token, addNotification]);

  return (
    <NotificationContext.Provider
      value={{
        list,
        addNotification,
        markReadLocal: markNotificationReadAndLocal,
        markNotificationReadAndLocal,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
