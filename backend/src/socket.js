const { Server } = require("socket.io");
const Notification = require("./models/Notification");
const ConfideMessage = require("./models/ConfideMessage");

let ioInstance = null;

// 🌐 Maps utilisateurs
const onlineUsers = new Map(); // userId -> Set<socketId>
const waitingUsers = new Map(); // userId -> { socketIds, userId, username, emotion, gender, preferredGender, currentRoom }

/**
 * Initialise le serveur Socket.IO
 * @param {http.Server} server 
 * @returns {Server} ioInstance
 */
function initializeSocket(server) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(server, {
    cors: {
      origin: [
        process.env.FRONTEND_URL || "http://localhost:3000",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("🟢 Nouveau client connecté :", socket.id);

    const emitToUser = (userId, event, data) => {
      const sockets = onlineUsers.get(userId.toString());
      if (sockets) {
        for (const sid of sockets) {
          ioInstance.to(sid).emit(event, data);
        }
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

      console.log(`✅ Utilisateur ${userId} connecté (${user.username})`);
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

    // --- Formation de pair ---
    socket.on("requestPair", (payload) => {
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

        waitingUsers.get(myId).currentRoom = roomId;
        waitingUsers.get(otherUserId).currentRoom = roomId;

        for (const sid of onlineUsers.get(myId)) ioInstance.sockets.sockets.get(sid)?.join(roomId);
        for (const sid of onlineUsers.get(otherUserId)) ioInstance.sockets.sockets.get(sid)?.join(roomId);

        const pairPayload = {
          pair: {
            user1Id: myId,
            user2Id: otherUserId,
            username: matched.username || "Anonyme",
            avatar: matched.avatar || null,
            roomId,
            pairId: roomId,
          },
        };

        emitToUser(myId, "pairConfirmed", pairPayload);
        emitToUser(otherUserId, "pairConfirmed", pairPayload);

        console.log(`🔗 Pair formé : ${myId} ↔ ${otherUserId} (room: ${roomId})`);
      } else {
        emitToUser(myId, "waitingForPair");
      }
    });

    // --- Envoi de messages ---
    socket.on("sendMessage", async (payload) => {
      try {
        console.log("💬 sendMessage reçu :", payload);
        if (!payload?.receiverId || !payload?.text) return;

        const senderId = payload.senderId.toString();
        const receiverId = payload.receiverId.toString();
        const roomId =
          payload.roomId ||
          waitingUsers.get(senderId)?.currentRoom ||
          waitingUsers.get(receiverId)?.currentRoom;
        if (!roomId) return;

        const message = await ConfideMessage.create({
          senderId,
          receiverId,
          text: payload.text,
          anonymityRequested: payload.anonymityRequested || false,
          roomId,
        });

        const normalized = {
          _id: message._id,
          text: message.text,
          sender: senderId === message.senderId.toString() ? "me" : "peer",
          createdAt: message.createdAt,
          anonymityRequested: message.anonymityRequested,
          anonymityRevealed: message.anonymityRevealed,
          roomId: message.roomId,
        };

        await Notification.create({
          userId: receiverId,
          senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        ioInstance.to(roomId).emit("newMessage", normalized);
        console.log(`📤 Message envoyé de ${senderId} à ${receiverId} dans ${roomId}`);
      } catch (err) {
        console.error("❌ Erreur sendMessage:", err);
      }
    });

    // --- Anonymat ---
    socket.on("requestAnonymity", ({ userId, senderName }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRequested", { senderId: userId, senderName });
    });

    socket.on("revealAnonymity", ({ userId, username, avatar }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRevealed", { senderId: userId, username, avatar });
    });

    // --- Déconnexion ---
    socket.on("userDisconnected", (userId) => handleDisconnect(userId, socket.id));
    socket.on("disconnect", () => handleDisconnect(null, socket.id));

    function handleDisconnect(userIdParam, socketId) {
      const uid =
        userIdParam?.toString() ||
        Array.from(onlineUsers.keys()).find((k) => onlineUsers.get(k).has(socketId));
      if (!uid) return;

      const sockets = onlineUsers.get(uid);
      if (sockets) {
        sockets.delete(socketId);
        if (sockets.size === 0) {
          onlineUsers.delete(uid);
          waitingUsers.delete(uid);
        }
      }
    }
  });

  return ioInstance;
}

function getIo() {
  if (!ioInstance) throw new Error("Socket.IO non initialisé.");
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
