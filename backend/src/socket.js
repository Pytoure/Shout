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
        process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com",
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

        // Cherche un utilisateur en attente compatible
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          if (id === myId) continue; // ignore self
          matched = w;
          break;
        }

        if (matched) {
          const otherSocketId = matched.socketId;
          const otherUserId = matched.userId;

          // notify le pair que quelqu’un veut se confier à lui
          ioInstance.to(otherSocketId).emit("incomingPairRequest", {
            sender: { id: myId, username: username || "Anonyme", emotion },
          });

          // notify le demandeur que sa demande a été livrée
          socket.emit("pairRequestDelivered", {
            target: { id: otherUserId, name: matched.username || "Anonyme" },
          });

          // retire le matched pour éviter multiples demandes
          waitingUsers.delete(otherUserId);
        } else {
          // pas de pair dispo -> mettre en attente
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

    // Répondre à une demande
    // payload: { responderId, senderId, accept, responderName, responderAvatar }
    socket.on("respondPair", (payload) => {
      try {
        if (!payload || !payload.senderId) return;
        const { responderId, senderId, accept, responderName, responderAvatar } = payload;
        const senderSocketId = onlineUsers.get(senderId.toString());
        if (!senderSocketId) return;

        ioInstance.to(senderSocketId).emit("pairResponse", {
          accepted: !!accept,
          pair: accept
            ? { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null }
            : null,
        });

        if (accept) {
          const responderSocketId = onlineUsers.get(responderId.toString());
          const roomId = `${senderId}_${responderId}_${Date.now()}`;
          if (responderSocketId) {
            ioInstance.to(responderSocketId).emit("pairConfirmed", {
              pair: { id: senderId, name: "Anonyme", avatar: null },
              roomId,
            });
          }
          ioInstance.to(senderSocketId).emit("pairConfirmed", {
            pair: { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null },
            roomId,
          });
        }
      } catch (err) {
        console.error("socket.respondPair error:", err);
      }
    });

    // Transfert messages
    // payload: { senderId, receiverId, text, createdAt? }
    socket.on("sendMessage", (payload) => {
      try {
        if (!payload || !payload.receiverId) return;
        const toSocketId = onlineUsers.get(payload.receiverId.toString());
        if (toSocketId) ioInstance.to(toSocketId).emit("newMessage", payload);
      } catch (err) {
        console.error("socket.sendMessage error:", err);
      }
    });

    // Déconnexion manuelle
    socket.on("userDisconnected", (userId) => {
      if (!userId) return;
      onlineUsers.delete(userId.toString());
      waitingUsers.delete(userId.toString());
      console.log("🔴 Utilisateur déconnecté (manual):", userId);
    });

    // Cleanup automatique
    socket.on("disconnect", () => {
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
  if (!ioInstance) throw new Error("Socket.IO not initialized. Call initializeSocket(server) first.");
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
