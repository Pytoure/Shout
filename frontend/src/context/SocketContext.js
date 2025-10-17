// ✅ src/context/SocketContext.js
import React, { createContext, useContext, useEffect, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const BACKEND_BASE =
  process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);

  if (!socketRef.current) {
    socketRef.current = io(BACKEND_BASE, {
      path: "/socket.io",
      transports: ["websocket"],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      autoConnect: false,
    });
  }

  const socket = socketRef.current;

  useEffect(() => {
    if (user) {
      socket.__localUser = user;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);
    } else {
      if (socket.connected) {
        socket.emit("userDisconnected", socket.__localUser?.id);
        socket.disconnect();
      }
    }
  }, [user, socket]);

  useEffect(() => {
    const handleConnect = () => {
      if (socket.__localUser) socket.emit("userConnected", socket.__localUser);
    };
    const handleDisconnect = (reason) => {
      if (["io server disconnect", "transport close", "ping timeout"].includes(reason)) {
        setTimeout(() => {
          if (!socket.connected) socket.connect();
        }, 2000);
      }
    };
    const handleError = (err) => console.warn("⚠️ Socket error:", err.message);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
    };
  }, [socket]);

  // --- Méthodes ---
  const connectUser = useCallback(
    (user) => {
      if (!user?.id) return;
      socket.__localUser = user;
      if (!socket.connected) socket.connect();
      socket.emit("userConnected", user);
    },
    [socket]
  );

  const disconnectUser = useCallback(
    (userId) => {
      if (userId) socket.emit("userDisconnected", userId);
    },
    [socket]
  );

  const sendPairRequest = useCallback((payload) => socket.emit("requestPair", payload), [socket]);
  const respondPairRequest = useCallback((payload) => socket.emit("respondToRequest", payload), [socket]);

  const onNewPairRequest = useCallback((cb) => socket.on("newPairRequest", cb), [socket]);
  const onPairRequestDelivered = useCallback((cb) => socket.on("pairRequestResponded", cb), [socket]);
  const onPairConfirmed = useCallback((cb) => socket.on("pairConfirmed", cb), [socket]);

  const sendMessage = useCallback((payload) => socket.emit("sendMessage", payload), [socket]);
  const onReceiveMessage = useCallback((cb) => socket.on("newMessage", cb), [socket]);

  const requestAnonymity = useCallback(() => socket.emit("requestAnonymity"), [socket]);
  const revealAnonymity = useCallback(() => socket.emit("revealAnonymity"), [socket]);
  const onAnonymityRequested = useCallback((cb) => socket.on("anonymityRequested", cb), [socket]);
  const onAnonymityRevealed = useCallback((cb) => socket.on("anonymityRevealed", cb), [socket]);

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
        requestAnonymity,
        revealAnonymity,
        onAnonymityRequested,
        onAnonymityRevealed,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
