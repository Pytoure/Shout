// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE = process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";
const SocketContext = createContext();

// 🔹 Normalisation de l’utilisateur
export const getSocketUser = (user) => ({
  id: user._id,
  userId: user._id,
  username: user.username,
  gender: user.gender,
  emotion: user.emotion || null,
});

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);

  // --- Connexion persistante unique ---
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
      } else {
        console.warn("⚠️ Aucun user lors du connect initial");
      }
    };

    const handleDisconnect = (reason) => console.log("🔴 Socket déconnecté :", reason);
    const handleError = (err) => console.warn("⚠️ Socket error:", err?.message || err);
    const handleReconnectAttempt = (n) => console.log(`🔄 Tentative de reconnexion #${n}`);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);
    socket.on("reconnect_attempt", handleReconnectAttempt);

    // --- Debug status toutes les 2s ---
    const interval = setInterval(() => {
      console.groupCollapsed("🟢 Socket Status");
      console.log("Socket ID:", socket.id);
      console.log("Connecté :", socket.connected);
      console.log("Tentatives de reconnexion :", socket.io?.reconnectionAttempts || 0);
      console.log("Reconnexion en cours :", socket.io?.reconnecting || false);
      console.groupEnd();
    }, 2000);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
      socket.off("reconnect_attempt", handleReconnectAttempt);
      clearInterval(interval);
    };
  }, [user]);

  const socket = socketRef.current;

  // --- Méthode connectUser ---
  const connectUser = useCallback(
    (u) => {
      if (!u) return;
      if (!socketRef.current) {
        console.warn("⚠️ Socket non initialisé au moment de connectUser");
        return;
      }
      const socket = socketRef.current;

      const mappedUser = {
        ...u,
        id: u.id || u._id || u.userId,
        userId: u.userId || u._id || u.id,
      };

      socket.__localUser = mappedUser;
      console.log("🧩 Données envoyées à userConnected :", mappedUser);

      if (!socket.connected) socket.connect();
      socket.emit("userConnected", mappedUser);
    },
    []
  );

  // 🔁 Reconnecter dès que user change
  useEffect(() => {
    if (user && socketRef.current) connectUser(user);
  }, [user, connectUser]);

  const disconnectUser = useCallback(
    (u) => {
      if (!u || !socketRef.current) return;
      const socket = socketRef.current;
      const userId = u.id || u._id;
      socket.emit("userDisconnected", userId);
    },
    []
  );

  const emit = useCallback((event, payload) => socketRef.current?.emit(event, payload), []);
  const on = useCallback((event, cb) => {
    if (!socketRef.current) return;
    const socket = socketRef.current;
    socket.on(event, cb);
    return () => socket.off(event, cb);
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connectUser,
        disconnectUser,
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
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
