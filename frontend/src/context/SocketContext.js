// src/context/SocketContext.js
import React, { createContext, useContext, useEffect } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE =
  process.env.REACT_APP_BACKEND_URL ||
  "https://shout-backend.onrender.com";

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

  useEffect(() => {
    if (user) {
      socket.__localUser = user;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);
    }

    return () => {
      // Optionnel : ne jamais déconnecter automatiquement pour garder la persistance
      // if (!user && socket.connected) socket.disconnect();
    };
  }, [user]);

  // Événements globaux
  useEffect(() => {
    socket.on("connect", () => console.log("✅ Socket connecté:", socket.id));
    socket.on("disconnect", (reason) => console.log("🔴 Socket déconnecté:", reason));
    socket.on("connect_error", (err) => console.warn("⚠️ Socket connect_error:", err.message));
    
    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("connect_error");
    };
  }, []);

  // Méthodes
  const connectUser = (user) => {
    if (!user || !user.id) return;
    socket.__localUser = user;
    if (!socket.connected) socket.connect();
    socket.emit("userConnected", user);
  };

  const disconnectUser = (userId) => {
    if (userId) socket.emit("userDisconnected", userId);
    if (socket.connected) socket.disconnect();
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
