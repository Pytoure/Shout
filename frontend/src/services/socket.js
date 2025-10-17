// src/socket.js
import { io } from "socket.io-client";

const BACKEND_BASE =
  process.env.REACT_APP_BACKEND_URL || "https://shout-backend.onrender.com";

const socket = io(BACKEND_BASE, {
  path: "/socket.io",
  transports: ["websocket"],
  withCredentials: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
  autoConnect: false,
});

// -------------------------------------
// ✅ Gestion de connexion stable
// -------------------------------------

let currentUser = null;
let reconnectInterval = null;

socket.on("connect", () => {
  console.log("✅ Socket connecté:", socket.id);
  if (currentUser) {
    socket.emit("userConnected", currentUser);
  }
});

socket.on("disconnect", (reason) => {
  console.warn("🔴 Socket déconnecté:", reason);
  if (currentUser) {
    // 🔁 relancer la reconnexion automatique
    tryReconnect();
  }
});

socket.on("connect_error", (err) => {
  console.error("⚠️ Erreur de connexion socket:", err.message);
  tryReconnect();
});

// -------------------------------------
// 🔁 Fonction de reconnexion automatique
// -------------------------------------
const tryReconnect = () => {
  if (socket.connected || !currentUser) return;
  if (reconnectInterval) clearInterval(reconnectInterval);

  reconnectInterval = setInterval(() => {
    if (!socket.connected && currentUser) {
      console.log("♻️ Tentative de reconnexion socket...");
      socket.connect();
    } else {
      clearInterval(reconnectInterval);
      reconnectInterval = null;
    }
  }, 3000);
};

// -------------------------------------
// 🧠 Fonctions publiques
// -------------------------------------
export const connectUser = (user) => {
  if (!user || !user.id) return;
  currentUser = user;

  if (!socket.connected) socket.connect();
  else socket.emit("userConnected", user);
};

export const disconnectUser = (userId) => {
  currentUser = null;
  if (userId) socket.emit("userDisconnected", userId);
  if (reconnectInterval) clearInterval(reconnectInterval);
  socket.disconnect();
};

// -------------------------------------
// 🔔 Événements pour le pair et messages
// -------------------------------------
export const sendPairRequest = (payload) => socket.emit("requestPair", payload);
export const respondPairRequest = (payload) => socket.emit("respondPair", payload);
export const onNewPairRequest = (cb) => socket.on("incomingPairRequest", cb);
export const onPairRequestDelivered = (cb) => socket.on("pairRequestDelivered", cb);
export const onPairConfirmed = (cb) => socket.on("pairConfirmed", cb);

export const sendMessage = (payload) => socket.emit("sendMessage", payload);
export const onReceiveMessage = (cb) => socket.on("newMessage", cb);

export default socket;
