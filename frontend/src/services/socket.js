// frontend/src/services/socket.js
import { io } from "socket.io-client";

const SERVER_URL =
  process.env.REACT_APP_SOCKET_URL ||
  (process.env.REACT_APP_API_URL
    ? process.env.REACT_APP_API_URL.replace(/\/$/, "")
    : "https://shout-backend.onrender.com");

const socket = io(SERVER_URL, {
  autoConnect: false,
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
});

// -------------------- Événements globaux --------------------
socket.on("connect", () => {
  console.log("✅ Socket connecté:", socket.id);
  if (socket.__localUserId) socket.emit("userConnected", socket.__localUserId);
});

socket.on("connect_error", (err) => {
  console.warn("⚠️ Socket connect_error:", err.message);
});

socket.on("disconnect", (reason) => {
  console.log("🔴 Socket déconnecté:", reason);
});

socket.on("reconnect", (attemptNumber) => {
  console.log(`🔄 Socket reconnecté (tentative ${attemptNumber}):`, socket.id);
  if (socket.__localUserId) socket.emit("userConnected", socket.__localUserId);
});

// -------------------- Connexion / Déconnexion utilisateur --------------------
export const connectUser = (userId, username) => {
  if (!userId) return;
  socket.__localUserId = userId;
  socket.__localUsername = username || null;
  if (!socket.connected) socket.connect();
  socket.emit("userConnected", userId);
};

export const disconnectUser = (userId) => {
  if (userId) socket.emit("userDisconnected", userId);
  if (socket.connected) socket.disconnect();
};

// -------------------- Gestion des demandes de pair --------------------
export const sendPairRequest = (payload) => socket.emit("requestPair", payload);
export const respondPairRequest = (payload) => socket.emit("respondPair", payload);
export const onNewPairRequest = (callback) => socket.on("newPairRequest", callback);
export const onPairRequestResponded = (callback) => socket.on("pairRequestResponded", callback);
export const onPairConfirmed = (callback) => socket.on("pairConfirmed", callback);

// -------------------- Gestion des messages --------------------
export const sendMessage = (payload) => socket.emit("sendMessage", payload);
export const onReceiveMessage = (callback) => socket.on("receiveMessage", callback);

// -------------------- Export du socket pour usage direct --------------------
export default socket;
