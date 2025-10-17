// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE =
  process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";

// --- Socket global unique ---
const socket = io(BACKEND_BASE, {
  path: "/socket.io",
  transports: ["websocket"],
  withCredentials: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
  autoConnect: false,
});

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();

  // --- Connexion globale au socket pour l'utilisateur courant ---
  useEffect(() => {
    if (user) {
      socket.__localUser = user;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);
    }
  }, [user]);

  // --- Gestion des événements globaux du socket ---
  useEffect(() => {
    const handleConnect = () => console.log("✅ Socket connecté:", socket.id);
    const handleDisconnect = (reason) => {
      console.log("🔴 Socket déconnecté:", reason);
      // ⚡ Reconnexion automatique si le socket a été coupé
      if (reason === "io server disconnect" || reason === "transport close") {
        socket.connect();
      }
    };
    const handleError = (err) => console.warn("⚠️ Socket connect_error:", err.message);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
    };
  }, []);

  // --- Méthodes pour les pages ---
  const connectUser = useCallback((user) => {
    if (!user || !user.id) return;
    socket.__localUser = user;
    if (!socket.connected) socket.connect();
    socket.emit("userConnected", user);
  }, []);

  const disconnectUser = useCallback((userId) => {
    if (userId) socket.emit("userDisconnected", userId);
  }, []);

  const sendPairRequest = useCallback((payload) => socket.emit("requestPair", payload), []);
  const respondPairRequest = useCallback((payload) => socket.emit("respondPair", payload), []);

  const onNewPairRequest = useCallback((cb) => socket.on("incomingPairRequest", cb), []);
  const onPairRequestDelivered = useCallback((cb) => socket.on("pairRequestDelivered", cb), []);
  const onPairConfirmed = useCallback((cb) => socket.on("pairConfirmed", cb), []);

  const sendMessage = useCallback((payload) => socket.emit("sendMessage", payload), []);
  const onReceiveMessage = useCallback((cb) => socket.on("newMessage", cb), []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connectUser,
        disconnectUser,
        sendPairRequest,
        respondPairRequest,
        onNewPairRequest,
        onPairRequestDelivered,
        onPairConfirmed,
        sendMessage,
        onReceiveMessage,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
