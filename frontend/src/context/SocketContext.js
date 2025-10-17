// src/context/SocketContext.js
import React, { createContext, useContext, useEffect } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE =
  process.env.REACT_APP_BACKEND_URL ||
  "https://shout-backend.onrender.com";

// Création du socket global unique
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

  // Connexion globale du socket pour l'utilisateur courant
  useEffect(() => {
    if (user) {
      socket.__localUser = user;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);
    }
  }, [user]);

  // Gestion des événements globaux du socket
  useEffect(() => {
    const handleConnect = () => console.log("✅ Socket connecté:", socket.id);
    const handleDisconnect = (reason) => console.log("🔴 Socket déconnecté:", reason);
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

  // Méthodes pour MeConfier et autres pages
  const connectUser = (user) => {
    if (!user || !user.id) return;
    socket.__localUser = user;
    if (!socket.connected) socket.connect();
    socket.emit("userConnected", user);
  };

  const disconnectUser = (userId) => {
    // ⚡ Émission d'une déconnexion utilisateur sans couper le socket global
    if (userId) socket.emit("userDisconnected", userId);
  };

  const sendPairRequest = (payload) => socket.emit("requestPair", payload);
  const respondPairRequest = (payload) => socket.emit("respondPair", payload);

  const onNewPairRequest = (cb) => socket.on("incomingPairRequest", cb);
  const onPairRequestDelivered = (cb) => socket.on("pairRequestDelivered", cb);
  const onPairConfirmed = (cb) => socket.on("pairConfirmed", cb);

  const sendMessage = (payload) => socket.emit("sendMessage", payload);
  const onReceiveMessage = (cb) => socket.on("newMessage", cb);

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
