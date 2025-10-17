const { Server } = require("socket.io");
const Notification = require("./models/Notification");
const ConfideMessage = require("./models/ConfideMessage");

let ioInstance = null;

// Maps pour les utilisateurs
const onlineUsers = new Map(); // userId -> Set<socketId>
const waitingUsers = new Map(); // userId -> { socketIds, userId, username, emotion, gender, preferredGender, currentRoom }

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
    console.log("✅ Client connecté :", socket.id);

    // --- Helper pour émettre vers tous les sockets d’un user ---
    const emitToUser = (userId, event, data) => {
      const sockets = onlineUsers.get(userId.toString());
      if (sockets) {
        for (const sid of sockets) ioInstance.to(sid).emit(event, data);
      }
    };

    // --- Connexion utilisateur ---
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
        currentRoom: null,
      });

      console.log("🟢 Utilisateur connecté :", userId, "→", socket.id);
    });

    // --- Rooms ---
    socket.on("joinRoom", (roomId) => {
      if (!roomId) return;
      socket.join(roomId);
      console.log(`🟢 Socket ${socket.id} rejoint la room ${roomId}`);
    });

    socket.on("leaveRoom", (roomId) => {
      if (!roomId) return;
      socket.leave(roomId);
      console.log(`🔴 Socket ${socket.id} quitte la room ${roomId}`);
    });

    // --- Demande de pair ---
    socket.on("requestPair", async (payload) => {
      try {
        if (!payload?.userId) return;
        const myId = payload.userId.toString();

        // Update onlineUsers et waitingUsers
        if (!onlineUsers.has(myId)) onlineUsers.set(myId, new Set());
        onlineUsers.get(myId).add(socket.id);

        waitingUsers.set(myId, {
          socketIds: onlineUsers.get(myId),
          userId: myId,
          username: payload.username || "Anonyme",
          emotion: payload.emotion || null,
          gender: payload.gender || "any",
          preferredGender: payload.preferredGender || "any",
          currentRoom: null,
        });

        // Recherche d’un pair compatible
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          if (id === myId || w.currentRoom) continue;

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

          // Met à jour currentRoom pour éviter double pairing
          waitingUsers.get(myId).currentRoom = roomId;
          waitingUsers.get(otherUserId).currentRoom = roomId;

          const payloadPair = {
            pair: {
              id: otherUserId,
              username: matched.username || "Anonyme",
              avatar: matched.avatar || null,
              roomId,
            },
          };

          // Émission pairConfirmed pour les deux utilisateurs
          emitToUser(myId, "pairConfirmed", payloadPair);
          emitToUser(otherUserId, "pairConfirmed", {
            pair: {
              id: myId,
              username: waitingUsers.get(myId).username,
              avatar: waitingUsers.get(myId).avatar || null,
              roomId,
            },
          });

          console.log(`🔗 Pair formé : ${myId} ↔ ${otherUserId} dans ${roomId}`);
        } else {
          emitToUser(myId, "waitingForPair");
        }
      } catch (err) {
        console.error("❌ requestPair error:", err);
      }
    });

    // --- Messages ---
    socket.on("sendMessage", async (payload) => {
      try {
        if (!payload?.receiverId || !payload?.roomId || !payload?.text) return;

        // Sauvegarde dans DB
        const message = await ConfideMessage.create({
          senderId: payload.senderId,
          receiverId: payload.receiverId,
          text: payload.text,
          anonymityRequested: payload.anonymityRequested || false,
          roomId: payload.roomId,
        });

        const normalized = {
          _id: message._id,
          text: message.text,
          sender: payload.senderId === payload.senderId ? "me" : "peer",
          createdAt: message.createdAt,
          anonymityRequested: message.anonymityRequested,
          anonymityRevealed: message.anonymityRevealed,
          roomId: message.roomId,
        };

        // Notifications
        await Notification.create({
          userId: payload.receiverId,
          senderId: payload.senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        // Envoi à tous les sockets dans la room
        ioInstance.to(payload.roomId).emit("newMessage", normalized);
      } catch (err) {
        console.error("❌ sendMessage error:", err);
      }
    });

    // --- Anonymat ---
    socket.on("requestAnonymity", async ({ userId }) => {
      try {
        emitToUser(userId, "anonymityRequested", {});
      } catch (err) {
        console.error("❌ requestAnonymity error:", err);
      }
    });

    socket.on("revealAnonymity", async ({ userId, username, avatar }) => {
      emitToUser(userId, "anonymityRevealed", { username, avatar });
    });

    // --- Déconnexion ---
    socket.on("userDisconnected", (userId) => handleDisconnect(userId, socket.id));
    socket.on("disconnect", () => handleDisconnect(null, socket.id));

    function handleDisconnect(userIdParam, socketId) {
      const uid = userIdParam?.toString() || Array.from(onlineUsers.keys()).find((k) => onlineUsers.get(k).has(socketId));
      if (!uid) return;

      const sockets = onlineUsers.get(uid);
      if (sockets) {
        sockets.delete(socketId);
        if (sockets.size === 0) {
          onlineUsers.delete(uid);
          waitingUsers.delete(uid);
        }
      }
      console.log("🔴 Utilisateur déconnecté :", uid);
    }
  });

  return ioInstance;
}

// --- Utilitaires ---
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
