// frontend/src/services/socket.js
import { io } from "socket.io-client";

const SERVER_URL = process.env.REACT_APP_SOCKET_URL || (process.env.REACT_APP_API_URL ? process.env.REACT_APP_API_URL.replace(/\/$/, "") : "https://shout-backend.onrender.com");

const socket = io(SERVER_URL, {
  autoConnect: false,
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
});

socket.on("connect", () => {
  console.log("Socket connecté:", socket.id);
});
socket.on("connect_error", (err) => {
  console.warn("Socket connect_error:", err.message);
});
socket.on("disconnect", (reason) => {
  console.log("Socket déconnecté:", reason);
});

export const connectUser = (userId, username) => {
  if (!userId) return;
  if (!socket.connected) socket.connect();
  socket.emit("userConnected", userId);
  // attach username locally for convenience if needed
  socket.__localUsername = username || null;
};

export const disconnectUser = (userId) => {
  if (userId) socket.emit("userDisconnected", userId);
  if (socket.connected) socket.disconnect();
};

export default socket;
