// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE = process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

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
    socket.__localUser = user;

    // --- DEBUG : exposer socket sur window ---
    window.socket = socket;

    const handleConnect = () => {
      console.log("✅ Socket connecté ! ID:", socket.id);
      socket.emit("userConnected", user);
    };
    const handleDisconnect = (reason) => {
      console.log("🔴 Socket déconnecté :", reason);
      if (["io server disconnect", "transport close", "ping timeout"].includes(reason)) {
        setTimeout(() => {
          if (!socket.connected) socket.connect();
        }, 2000);
      }
    };
    const handleError = (err) => console.warn("⚠️ Socket error:", err.message);
    const handleReconnectAttempt = (n) => console.log(`🔄 Tentative de reconnexion #${n}`);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);
    socket.on("reconnect_attempt", handleReconnectAttempt);

    // --- Monitoring console toutes les 1s ---
    const interval = setInterval(() => {
     console.groupCollapsed("Socket Status");
      console.log("🟢 Socket ID:", socket.id || "non connecté");
      console.log("🔹 Connecté :", socket.connected);
      console.log("🔹 Tentatives de reconnexion :", socket.io?.reconnectionAttempts || 0);
      console.log("🔹 Reconnexion en cours :", socket.io?.reconnecting || false);
    }, 1000);

    return () => {
      socket.emit("userDisconnected", user.id);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
      socket.off("reconnect_attempt", handleReconnectAttempt);
      clearInterval(interval);
      socket.disconnect();
    };
  }, [user]);

  const socket = socketRef.current;

  // --- Méthodes simplifiées ---
  const connectUser = useCallback(
    (u) => {
      if (!u?.id || !socket) return;
      socket.__localUser = u;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", u);
    },
    [socket]
  );

  const disconnectUser = useCallback((userId) => {
    if (socket && userId) socket.emit("userDisconnected", userId);
  }, [socket]);

  const emit = useCallback((event, payload) => socket?.emit(event, payload), [socket]);
  const on = useCallback(
    (event, cb) => {
      if (!socket) return;
      socket.on(event, cb);
      return () => socket.off(event, cb);
    },
    [socket]
  );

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
        requestAnonymity: () => emit("requestAnonymity"),
        revealAnonymity: () => emit("revealAnonymity"),
        onAnonymityRequested: (cb) => on("anonymityRequested", cb),
        onAnonymityRevealed: (cb) => on("anonymityRevealed", cb),
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
