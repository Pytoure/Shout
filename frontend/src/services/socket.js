// src/socket.js
import { io } from "socket.io-client";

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
  autoConnect: false, // On connecte manuellement
});

// -------------------- Événements globaux --------------------
socket.on("connect", () => {
  console.log("✅ Socket connecté:", socket.id);
  if (socket.__localUser) {
    socket.emit("userConnected", socket.__localUser);
  }
});

socket.on("connect_error", (err) => {
  console.warn("⚠️ Socket connect_error:", err.message);
});

socket.on("disconnect", (reason) => {
  console.log("🔴 Socket déconnecté:", reason);

  // ⚡ Reconnexion automatique si le socket a été déconnecté involontairement
  if (socket.__localUser && reason !== "io client disconnect") {
    console.log("⏳ Tentative de reconnexion automatique...");
    socket.connect();
  }
});

// -------------------- Connexion / Déconnexion utilisateur --------------------
export const connectUser = (user) => {
  if (!user || !user.id) return;
  socket.__localUser = user;
  if (!socket.connected) socket.connect();
  socket.emit("userConnected", user);
};

export const disconnectUser = (userId) => {
  if (userId) socket.emit("userDisconnected", userId);
  // ❌ Ne pas faire socket.disconnect() ici pour garder le socket global actif
};

// -------------------- Gestion des demandes de pair --------------------
export const sendPairRequest = (payload) => socket.emit("requestPair", payload);
export const respondPairRequest = (payload) => socket.emit("respondPair", payload);
export const onNewPairRequest = (cb) => socket.on("incomingPairRequest", cb);
export const onPairRequestDelivered = (cb) => socket.on("pairRequestDelivered", cb);
export const onPairConfirmed = (cb) => socket.on("pairConfirmed", cb);

// -------------------- Messages --------------------
export const sendMessage = (payload) => socket.emit("sendMessage", payload);
export const onReceiveMessage = (cb) => socket.on("newMessage", cb);

export default socket;
