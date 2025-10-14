// backend/src/socket.js
const { Server } = require("socket.io");

let ioInstance = null;

// userId (string) -> socketId
const onlineUsers = new Map();

// userId (string) -> { socketId, userId, username, emotion, preferredGender }
const waitingUsers = new Map();

function initializeSocket(server) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(server, {
    cors: {
      origin: [
        process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com",
        "http://localhost:3000", // pour tests locaux
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("✅ Nouveau client connecté :", socket.id);

    // -------------------- Enregistrement utilisateur --------------------
    socket.on("userConnected", (userId) => {
      if (!userId) return;
      onlineUsers.set(userId.toString(), socket.id);
      console.log("🟢 Utilisateur connecté :", userId, "→", socket.id);
    });

    // -------------------- Requête pour trouver un pair --------------------
    socket.on("requestPair", (payload) => {
      try {
        if (!payload || !payload.userId) return;
        const { userId, username, emotion, preferredGender } = payload;
        const myId = userId.toString();

        // 🔄 (Ré)-initialisation si déjà en attente
        waitingUsers.set(myId, {
          socketId: socket.id,
          userId: myId,
          username: username || "Anonyme",
          emotion: emotion || null,
          preferredGender: preferredGender || "any",
        });

        // 🔍 Recherche d’un autre utilisateur en attente
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          if (id === myId) continue;
          // (Optionnel) Filtrage par genre préféré
          if (
            (w.preferredGender === "any" || w.preferredGender === payload.gender) &&
            (preferredGender === "any" || preferredGender === w.gender)
          ) {
            matched = w;
            break;
          }
        }

        if (matched) {
          const otherSocketId = matched.socketId;
          const otherUserId = matched.userId;

          // Notifie les deux côtés
          ioInstance.to(otherSocketId).emit("incomingPairRequest", {
            sender: { id: myId, username: username || "Anonyme", emotion },
          });

          socket.emit("pairRequestDelivered", {
            target: { id: otherUserId, name: matched.username || "Anonyme" },
          });

          // Supprimer des attentes
          waitingUsers.delete(otherUserId);
          waitingUsers.delete(myId);
        } else {
          socket.emit("waitingForPair");
        }
      } catch (err) {
        console.error("❌ socket.requestPair error:", err);
      }
    });

    // -------------------- Répondre à une demande --------------------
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

          // 🔗 Les deux utilisateurs rejoignent la même room
          socket.join(roomId);
          if (responderSocketId) ioInstance.sockets.sockets.get(responderSocketId)?.join(roomId);

          // Envoi de confirmation aux deux
          ioInstance.to(roomId).emit("pairConfirmed", {
            roomId,
            users: [
              { id: senderId, name: "Anonyme", avatar: null },
              { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null },
            ],
          });
        }
      } catch (err) {
        console.error("❌ socket.respondPair error:", err);
      }
    });

    // -------------------- Transfert de messages --------------------
    socket.on("sendMessage", (payload) => {
      try {
        if (!payload || !payload.receiverId) return;
        const toSocketId = onlineUsers.get(payload.receiverId.toString());
        if (toSocketId) ioInstance.to(toSocketId).emit("newMessage", payload);
      } catch (err) {
        console.error("❌ socket.sendMessage error:", err);
      }
    });

    // -------------------- Déconnexion manuelle --------------------
    socket.on("userDisconnected", (userId) => {
      if (!userId) return;
      onlineUsers.delete(userId.toString());
      waitingUsers.delete(userId.toString());
      console.log("🔴 Utilisateur déconnecté (manuel):", userId);
    });

    // -------------------- Déconnexion automatique --------------------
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

// -------------------- Utilitaires --------------------
function getIo() {
  if (!ioInstance) throw new Error("Socket.IO non initialisé. Appelle initializeSocket(server) d’abord.");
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
