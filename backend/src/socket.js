// backend/src/socket.js
const { Server } = require("socket.io");
const Notification = require("./models/Notification");

let ioInstance = null;

// userId -> Set de socketIds
const onlineUsers = new Map();

// userId -> { socketIds: Set, userId, username, emotion, gender, preferredGender }
const waitingUsers = new Map();

function initializeSocket(server) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(server, {
    cors: {
      origin: [
        process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com",
        "http://localhost:3000",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("✅ Nouveau client connecté :", socket.id);

    // -------------------- Enregistrement utilisateur --------------------
    socket.on("userConnected", (user) => {
      if (!user?.id) return;
      const userId = user.id.toString();

      // Ajouter le socket dans onlineUsers
      if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
      onlineUsers.get(userId).add(socket.id);

      // Ajouter dans waitingUsers ou mettre à jour
      waitingUsers.set(userId, {
        socketIds: onlineUsers.get(userId),
        userId,
        username: user.username || "Anonyme",
        emotion: user.emotion || null,
        gender: user.gender || "any",
        preferredGender: user.preferredGender || "any",
      });

      console.log("🟢 Utilisateur connecté :", userId, "→", socket.id);
    });

    // -------------------- Requête pour trouver un pair --------------------
    socket.on("requestPair", async (payload) => {
      try {
        if (!payload?.userId) return;
        const myId = payload.userId.toString();

        // Mettre à jour infos utilisateur
        if (!onlineUsers.has(myId)) onlineUsers.set(myId, new Set());
        onlineUsers.get(myId).add(socket.id);

        waitingUsers.set(myId, {
          socketIds: onlineUsers.get(myId),
          userId: myId,
          username: payload.username || "Anonyme",
          emotion: payload.emotion || null,
          gender: payload.gender || "any",
          preferredGender: payload.preferredGender || "any",
        });

        // 🔍 Recherche d’un autre utilisateur compatible
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          if (id === myId) continue;

          // ✅ Vérifier si en ligne
          if (!onlineUsers.has(w.userId)) continue;

          // ✅ Filtrage par genre et émotion
          const genderMatch =
            (w.preferredGender === "any" || w.preferredGender === payload.gender) &&
            (payload.preferredGender === "any" || payload.preferredGender === w.gender);
          const emotionMatch = !payload.emotion || !w.emotion || payload.emotion === w.emotion;

          if (genderMatch && emotionMatch) {
            matched = w;
            break;
          }
        }

        if (matched) {
          const otherUserId = matched.userId;
          const roomId = `${myId}_${otherUserId}_${Date.now()}`;

          // 🔁 Émettre pairConfirmed à tous les appareils des deux utilisateurs
          const payloadPair = {
            roomId,
            users: [
              { id: myId, name: payload.username || "Anonyme", avatar: null },
              { id: otherUserId, name: matched.username || "Anonyme", avatar: null },
            ],
          };

          for (const sid of onlineUsers.get(myId)) {
            ioInstance.to(sid).emit("pairConfirmed", payloadPair);
          }
          for (const sid of onlineUsers.get(otherUserId)) {
            ioInstance.to(sid).emit("pairConfirmed", payloadPair);
          }

          // 🧹 Supprimer les utilisateurs de la queue
          waitingUsers.delete(myId);
          waitingUsers.delete(otherUserId);
        } else {
          // Aucun pair disponible, on peut renvoyer un statut si nécessaire
          for (const sid of onlineUsers.get(myId)) {
            ioInstance.to(sid).emit("waitingForPair");
          }
        }
      } catch (err) {
        console.error("❌ socket.requestPair error:", err);
      }
    });

    // -------------------- Transfert de messages --------------------
    socket.on("sendMessage", async (payload) => {
      try {
        if (!payload?.receiverId) return;
        const receiverSockets = onlineUsers.get(payload.receiverId.toString());
        if (!receiverSockets) return;

        await Notification.create({
          userId: payload.receiverId,
          senderId: payload.senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        for (const sid of receiverSockets) {
          ioInstance.to(sid).emit("newNotification", {
            type: "message",
            message: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
            senderId: payload.senderId,
          });
          ioInstance.to(sid).emit("newMessage", payload);
        }
      } catch (err) {
        console.error("❌ socket.sendMessage error:", err);
      }
    });

    // -------------------- Déconnexion manuelle --------------------
    socket.on("userDisconnected", (userId) => {
      if (!userId) return;
      const sockets = onlineUsers.get(userId.toString());
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId.toString());
          waitingUsers.delete(userId.toString());
        }
      }
      console.log("🔴 Utilisateur déconnecté (manuel):", userId);
    });

    // -------------------- Déconnexion automatique --------------------
    socket.on("disconnect", () => {
      for (const [uid, sockets] of onlineUsers.entries()) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          if (sockets.size === 0) {
            onlineUsers.delete(uid);
            waitingUsers.delete(uid);
          }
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
  if (!ioInstance)
    throw new Error("Socket.IO non initialisé. Appelle initializeSocket(server) d’abord.");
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
