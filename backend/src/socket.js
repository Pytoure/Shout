// backend/src/socket.js
const { Server } = require("socket.io");

let ioInstance = null;
const onlineUsers = new Map(); // userId (string) -> socketId
const waitingUsers = new Map(); // userId (string) -> { socketId, userId, username, emotion, preferredGender }

function initializeSocket(server) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(server, {
    cors: {
      origin: [
        process.env.FRONTEND_URL || "http://192.168.144.108:3000",
        "http://localhost:3000",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("✅ Nouveau client connecté (socket.io) :", socket.id);

    // Enregistrement utilisateur connecté
    socket.on("userConnected", (userId) => {
      if (!userId) return;
      onlineUsers.set(userId.toString(), socket.id);
      console.log("🟢 Utilisateur connecté :", userId, "→", socket.id);
    });

    // Requête pour trouver un pair
    // payload: { userId, username, emotion, preferredGender }
    socket.on("requestPair", (payload) => {
      try {
        if (!payload || !payload.userId) return;
        const { userId, username, emotion, preferredGender } = payload;
        const myId = userId.toString();

        // Si déjà en attente, on remplace (ou on ré-initialise)
        if (waitingUsers.has(myId)) {
          waitingUsers.set(myId, {
            socketId: socket.id,
            userId: myId,
            username: username || "Anonyme",
            emotion: emotion || null,
            preferredGender: preferredGender || "any",
          });
          socket.emit("waitingForPair");
          return;
        }

        // Cherche un utilisateur en attente compatible (premier trouvé, respect du preferredGender simplifié)
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          // ignore self
          if (id === myId) continue;
          // simple gender filtering skipped here (if you want, add user gender info)
          // We will accept the first waiting user for simplicity and to avoid multi-sends.
          matched = w;
          break;
        }

        if (matched) {
          // matched is the waiting user's record
          const otherSocketId = matched.socketId;
          const otherUserId = matched.userId;

          // notify the chosen user (the one who was waiting) that a specific sender wants to pair
          ioInstance.to(otherSocketId).emit("incomingPairRequest", {
            sender: { id: myId, username: username || "Anonyme", emotion },
          });

          // Also notify the requester that the request has been delivered to that specific user (optional)
          socket.emit("pairRequestDelivered", {
            target: { id: otherUserId, name: matched.username || "Anonyme" },
          });

          // Keep both entries but mark that other user has a pending request from myId
          // We'll wait for the other user to accept/refuse; the other side should call API respondToRequest and/or emit 'respondPair'
          // Remove matched from waitingUsers to prevent multiple offers
          waitingUsers.delete(otherUserId);
        } else {
          // No available pair right now -> put this user in the waiting queue
          waitingUsers.set(myId, {
            socketId: socket.id,
            userId: myId,
            username: username || "Anonyme",
            emotion: emotion || null,
            preferredGender: preferredGender || "any",
          });
          socket.emit("waitingForPair");
        }
      } catch (err) {
        console.error("socket.requestPair error:", err);
      }
    });

    // Respond pair directly via socket (used in DemandesPair)
    // payload: { responderId, senderId, accept, responderName, responderAvatar }
    socket.on("respondPair", (payload) => {
      try {
        if (!payload || !payload.senderId) return;
        const { responderId, senderId, accept, responderName, responderAvatar } = payload;
        const senderSocketId = onlineUsers.get(senderId.toString());
        if (!senderSocketId) {
          // sender offline
          return;
        }

        // notify the original sender about the response
        ioInstance.to(senderSocketId).emit("pairResponse", {
          accepted: !!accept,
          pair: accept
            ? { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null }
            : null,
        });

        if (accept) {
          // also notify both parties that pairing is confirmed and provide pair info (so they can navigate)
          const responderSocketId = onlineUsers.get(responderId.toString());
          if (responderSocketId) {
            ioInstance.to(responderSocketId).emit("pairConfirmed", {
              pair: { id: senderId, name: "Anonyme", avatar: null },
              roomId: `${senderId}_${responderId}_${Date.now()}`,
            });
          }
          ioInstance.to(senderSocketId).emit("pairConfirmed", {
            pair: { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null },
            roomId: `${senderId}_${responderId}_${Date.now()}`,
          });
        } else {
          // if refused, nothing more to do
        }
      } catch (err) {
        console.error("socket.respondPair error:", err);
      }
    });

    // Forward messages: payload { senderId, receiverId, text, createdAt? }
    socket.on("sendMessage", (payload) => {
      try {
        if (!payload || !payload.receiverId) return;
        const toSocketId = onlineUsers.get(payload.receiverId.toString());
        if (toSocketId) {
          ioInstance.to(toSocketId).emit("newMessage", payload);
        }
      } catch (err) {
        console.error("socket.sendMessage error:", err);
      }
    });

    // Manual disconnect event
    socket.on("userDisconnected", (userId) => {
      if (!userId) return;
      onlineUsers.delete(userId.toString());
      waitingUsers.delete(userId.toString());
      console.log("🔴 Utilisateur déconnecté (manual):", userId);
    });

    // Cleanup on socket disconnect
    socket.on("disconnect", () => {
      // remove from onlineUsers & waitingUsers if present
      for (const [uid, sid] of onlineUsers.entries()) {
        if (sid === socket.id) {
          onlineUsers.delete(uid);
          waitingUsers.delete(uid);
          console.log("🔴 Utilisateur déconnecté (socket):", uid);
          break;
        }
      }
    });
  });

  return ioInstance;
}

function getIo() {
  if (!ioInstance) {
    throw new Error("Socket.IO not initialized. Call initializeSocket(server) first.");
  }
  return ioInstance;
}

function getOnlineUsers() {
  return onlineUsers;
}

module.exports = {
  initializeSocket,
  getIo,
  getOnlineUsers,
};
