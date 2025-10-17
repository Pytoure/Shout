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

      if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
      onlineUsers.get(userId).add(socket.id);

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

    // -------------------- Gestion des rooms --------------------
    socket.on("joinRoom", (roomId) => {
      if (roomId) {
        socket.join(roomId);
        console.log(`🟢 Socket ${socket.id} a rejoint la room ${roomId}`);
      }
    });

    socket.on("leaveRoom", (roomId) => {
      if (roomId) {
        socket.leave(roomId);
        console.log(`🔴 Socket ${socket.id} a quitté la room ${roomId}`);
      }
    });

    // -------------------- Requête pour trouver un pair --------------------
    socket.on("requestPair", async (payload) => {
      try {
        if (!payload?.userId) return;
        const myId = payload.userId.toString();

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
          if (!onlineUsers.has(w.userId)) continue;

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

          const payloadPair = {
            pair: {
              id: otherUserId,
              username: matched.username || "Anonyme",
              avatar: matched.avatar || null,
              roomId,
            },
          };

          // 🔁 Émettre pairConfirmed à tous les sockets des deux utilisateurs
          for (const sid of onlineUsers.get(myId)) {
            ioInstance.to(sid).emit("pairConfirmed", payloadPair);
          }
          for (const sid of onlineUsers.get(otherUserId)) {
            ioInstance.to(sid).emit("pairConfirmed", payloadPair);
          }

          // 🧹 Supprimer de la queue
          waitingUsers.delete(myId);
          waitingUsers.delete(otherUserId);
        } else {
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
        if (!payload?.receiverId || !payload?.roomId) return;

        // Sauvegarde notification
        await Notification.create({
          userId: payload.receiverId,
          senderId: payload.senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        // 🔁 Émettre uniquement dans la room pour tous les sockets présents
        ioInstance.to(payload.roomId).emit("newMessage", payload);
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
