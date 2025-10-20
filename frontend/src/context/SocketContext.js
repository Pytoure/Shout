// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

// ===============================
// 🔧 CONFIGURATION DE BASE
// ===============================
const BACKEND_BASE = process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";
const SocketContext = createContext();

// 🔹 Fonction utilitaire pour normaliser un utilisateur
export const getSocketUser = (user) => ({
  id: user?._id,
  userId: user?._id,
  username: user?.username,
  gender: user?.gender,
  emotion: user?.emotion || null,
});

// ===============================
// 🔌 SOCKET PROVIDER
// ===============================
export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);

  // -------------------------------
  // 1️⃣ Initialisation du socket
  // -------------------------------
  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = io(BACKEND_BASE, {
        path: "/socket.io",
        transports: ["websocket"],
        withCredentials: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 2000,
      });
    }

    const socket = socketRef.current;

    const handleConnect = () => {
      console.log("✅ Socket connecté ! ID:", socket.id);
      if (user) {
        const localUser = getSocketUser(user);
        socket.__localUser = localUser;
        socket.emit("userConnected", localUser);
      }
    };

    const handleDisconnect = (reason) => console.log("🔴 Socket déconnecté :", reason);
    const handleError = (err) => console.warn("⚠️ Socket error:", err?.message || err);
    const handleReconnectAttempt = (n) => console.log(`🔄 Tentative de reconnexion #${n}`);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);
    socket.on("reconnect_attempt", handleReconnectAttempt);

    // Debug toutes les 3s
    const interval = setInterval(() => {
      console.groupCollapsed("🟢 Socket Status");
      console.log("Socket ID:", socket.id);
      console.log("Connecté :", socket.connected);
      console.log("Tentatives de reconnexion :", socket.io?.reconnectionAttempts || 0);
      console.groupEnd();
    }, 3000);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
      socket.off("reconnect_attempt", handleReconnectAttempt);
      clearInterval(interval);
    };
  }, [user]);

  const socket = socketRef.current;

  // -------------------------------
  // 2️⃣ Fonctions utilitaires
  // -------------------------------
  const connectUser = useCallback(
    (u) => {
      if (!u || !socketRef.current) return;
      const mappedUser = {
        ...u,
        id: u.id || u._id || u.userId,
        userId: u.userId || u._id || u.id,
      };
      socketRef.current.__localUser = mappedUser;
      console.log("🧩 Données envoyées à userConnected :", mappedUser);
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", mappedUser);
    },
    []
  );

  useEffect(() => {
    if (user && socketRef.current) connectUser(user);
  }, [user, connectUser]);

  const disconnectUser = useCallback((u) => {
    if (!u || !socketRef.current) return;
    socketRef.current.emit("userDisconnected", u.id || u._id);
  }, []);

  // -------------------------------
  // 3️⃣ Emission & Écoute
  // -------------------------------
  const emit = useCallback((event, payload) => {
    if (!socketRef.current || !socketRef.current.connected) {
      console.warn(`❌ Socket non connecté pour "${event}"`);
      return;
    }
    console.log(`🚀 Emission "${event}" :`, payload);
    socketRef.current.emit(event, payload);
  }, []);

  const on = useCallback((event, cb) => {
    if (!socketRef.current) return;
    socketRef.current.on(event, cb);
    return () => socketRef.current.off(event, cb);
  }, []);

  // -------------------------------
  // 4️⃣ Gestion sons & notifications
  // -------------------------------
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);

  const playSound = (fileName) => {
    if (!fileName || isMobile) return; // ⚠️ Désactive audio auto sur mobile
    try {
      const audio = new Audio(`/sounds/${fileName}`);
      audio.volume = 0.8;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => console.warn("🔇 Impossible de jouer le son :", fileName));
      }
    } catch (err) {
      console.warn("⚠️ Erreur audio :", err);
    }
  };

  const showNotification = (title, body, icon = "/icons/message.png", badge = "/icons/badge.png") => {
    if (!("Notification" in window) || isMobile) return; // ⚠️ Pas de notif sur mobile auto
    if (Notification.permission === "granted") {
      new Notification(title, { body, icon, badge });
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission().then((perm) => {
        if (perm === "granted") new Notification(title, { body, icon, badge });
      });
    }
  };

  // Écoute globale des messages
  useEffect(() => {
    if (!socketRef.current) return;
    const handleNewMessage = (msg) => {
      console.log("💬 Nouveau message reçu :", msg);
      playSound("message.mp3");
      showNotification("Nouveau message", msg.text || "Quelqu’un t’a envoyé un message !");
    };
    socketRef.current.on("newMessage", handleNewMessage);
    return () => socketRef.current.off("newMessage", handleNewMessage);
  }, []);

  // -------------------------------
  // 5️⃣ Valeur du contexte
  // -------------------------------
  return (
    <SocketContext.Provider
      value={{
        socket,
        connectUser,
        disconnectUser,
        emit,
        on,
        sendPairRequest: (p) => emit("requestPair", p),
        respondPairRequest: (p) => emit("respondToRequest", p),
        onNewPairRequest: (cb) => on("newPairRequest", cb),
        onPairRequestDelivered: (cb) => on("pairRequestResponded", cb),
        onPairConfirmed: (cb) => on("pairConfirmed", cb),
        sendMessage: (p) => emit("sendMessage", p),
        onReceiveMessage: (cb) => on("newMessage", cb),
        requestAnonymity: (p) => emit("requestAnonymity", p),
        revealAnonymity: (p) => emit("revealAnonymity", p),
        onAnonymityRequested: (cb) => on("anonymityRequested", cb),
        onAnonymityRevealed: (cb) => on("anonymityRevealed", cb),
        joinRoom: (roomId) => emit("joinRoom", roomId),
        leaveRoom: (roomId) => emit("leaveRoom", roomId),
        playSound,
        showNotification,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

// ===============================
// 🔁 Hook d’accès
// ===============================
export const useSocket = () => useContext(SocketContext);
