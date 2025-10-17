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

  // --- Initialisation du socket unique ---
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

  // --- Connexion automatique quand l'utilisateur est authentifié ---
  useEffect(() => {
    if (user) {
      socket.__localUser = user;

      if (!socket.connected) {
        socket.connect();
      }

      socket.emit("userConnected", user);
      console.log("🟢 Tentative de connexion socket pour:", user.username);
    } else {
      // Déconnexion complète uniquement si l'utilisateur se déconnecte vraiment
      if (socket.connected) {
        socket.emit("userDisconnected");
        socket.disconnect();
        console.log("🚪 Socket déconnecté car utilisateur non connecté");
      }
    }
  }, [user, socket]);

  // --- Gestion des événements globaux ---
  useEffect(() => {
    const handleConnect = () => {
      console.log("✅ Socket connecté:", socket.id);
      if (socket.__localUser) {
        socket.emit("userConnected", socket.__localUser);
      }
    };

    const handleDisconnect = (reason) => {
      console.warn("🔴 Socket déconnecté:", reason);
      // ✅ Reconnexion automatique après perte de transport ou timeout
      if (
        ["io server disconnect", "transport close", "ping timeout"].includes(reason)
      ) {
        console.log("♻️ Tentative de reconnexion socket...");
        setTimeout(() => {
          if (!socket.connected) socket.connect();
        }, 2000);
      }
    };

    const handleError = (err) =>
      console.warn("⚠️ Erreur socket:", err.message);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
    };
  }, [socket]);

  // --- Méthodes disponibles globalement ---
  const connectUser = useCallback(
    (user) => {
      if (!user || !user.id) return;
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

  const sendPairRequest = useCallback(
    (payload) => socket.emit("requestPair", payload),
    [socket]
  );
  const respondPairRequest = useCallback(
    (payload) => socket.emit("respondPair", payload),
    [socket]
  );

  const onNewPairRequest = useCallback(
    (cb) => socket.on("incomingPairRequest", cb),
    [socket]
  );
  const onPairRequestDelivered = useCallback(
    (cb) => socket.on("pairRequestDelivered", cb),
    [socket]
  );
  const onPairConfirmed = useCallback(
    (cb) => socket.on("pairConfirmed", cb),
    [socket]
  );

  const sendMessage = useCallback(
    (payload) => socket.emit("sendMessage", payload),
    [socket]
  );
  const onReceiveMessage = useCallback(
    (cb) => socket.on("newMessage", cb),
    [socket]
  );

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
