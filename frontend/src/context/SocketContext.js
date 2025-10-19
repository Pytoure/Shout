// src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE = process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";

const SocketContext = createContext();

export const getSocketUser = (user) => ({ 
  userId: user._id, 
  username: user.username, 
  gender: user.gender,
  emotion: user.emotion || null
});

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

    // --- Mapping _id → id pour le socket ---
    const localUser = getSocketUser(user);
    socket.__localUser = localUser;
    window.socket = socket; // debug

    // --- Event handlers ---
    const handleConnect = () => {
      console.log("✅ Socket connecté ! ID:", socket.id);
      socket.emit("userConnected", localUser);
    };
    const handleDisconnect = (reason) => {
      console.log("🔴 Socket déconnecté :", reason);
    };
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
      socket.emit("userDisconnected", localUser.id);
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
      if (!u || !socket) return;
      const mappedUser = { ...u, id: u._id };
      socket.__localUser = mappedUser;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", mappedUser);
    },
    [socket]
  );

  const disconnectUser = useCallback(
    (u) => {
      if (socket && u) {
        const userId = u.id || u._id;
        socket.emit("userDisconnected", userId);
      }
    },
    [socket]
  );

  const emit = useCallback(
    (event, payload) => {
      console.log("📤 Emit", event, payload);
      socket?.emit(event, payload);
    },
    [socket]
  );

  const on = useCallback(
    (event, cb) => {
      if (!socket) return;
      console.log("📥 Listening to", event);
      socket.on(event, (data) => {
        console.log("📩 Received", event, data);
        cb(data);
      });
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
