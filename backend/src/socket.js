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
        process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com",
        "http://localhost:3000",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("🟢 [1] Nouveau client connecté :", socket.id);

    // 🔹 Helper pour émettre vers tous les sockets d’un utilisateur
    const emitToUser = (userId, event, data) => {
      const sockets = onlineUsers.get(userId.toString());
      if (sockets) {
        for (const sid of sockets) {
          ioInstance.to(sid).emit(event, data);
        }
      } else {
        console.warn(`⚠️ [emitToUser] Aucun socket trouvé pour user ${userId}`);
      }
    };

    // --- Connexion utilisateur ---
    socket.on("userConnected", (user) => {
      if (!user?.id) {
        console.warn("⚠️ [2] userConnected appelé sans user.id");
        return;
      }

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

      console.log(`✅ [3] Utilisateur ${userId} connecté (${user.username})`);
      console.log("📊 [3.1] Utilisateurs en ligne :", Array.from(onlineUsers.keys()));
      console.log("📋 [3.2] waitingUsers :", Array.from(waitingUsers.keys()));
    });

    // --- Rooms ---
    socket.on("joinRoom", (roomId) => {
      if (!roomId) return;
      socket.join(roomId);
      console.log(`🟢 [4] Socket ${socket.id} rejoint la room ${roomId}`);
    });

    socket.on("leaveRoom", (roomId) => {
      if (!roomId) return;
      socket.leave(roomId);
      console.log(`🔴 [5] Socket ${socket.id} quitte la room ${roomId}`);
    });

    // --- Demande de pair ---
    socket.on("requestPair", async (payload) => {
      console.log("🟡 [6] Tentative de pair pour :", payload?.userId);
      console.log("📋 [6.1] waitingUsers avant recherche :", Array.from(waitingUsers.entries()).map(([id, u]) => ({
        id,
        username: u.username,
        gender: u.gender,
        prefGender: u.preferredGender,
        emotion: u.emotion,
        room: u.currentRoom
      })));

      try {
        if (!payload?.userId) {
          console.warn("⚠️ [6.2] requestPair appelé sans userId");
          return;
        }

        const myId = payload.userId.toString();

        // Mise à jour / ajout de l'utilisateur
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

          // Met à jour currentRoom
          waitingUsers.get(myId).currentRoom = roomId;
          waitingUsers.get(otherUserId).currentRoom = roomId;

          // Rejoint la room
          for (const sid of onlineUsers.get(myId)) ioInstance.sockets.sockets.get(sid)?.join(roomId);
          for (const sid of onlineUsers.get(otherUserId)) ioInstance.sockets.sockets.get(sid)?.join(roomId);

          // Émet les confirmations
          emitToUser(myId, "pairConfirmed", {
          pair: {
            user1Id: myId,
            user2Id: otherUserId,
            username: matched.username || "Anonyme",
            avatar: matched.avatar || null,
            roomId,
          },
        });

            emitToUser(myId, "pairConfirmed", {
            pair: {
              user1Id: myId,
              user2Id: otherUserId,
              username: matched.username || "Anonyme",
              avatar: matched.avatar || null,
              roomId,
              pairId: roomId  // ✅ ajoute ça
            },
          });

          console.log(`🔗 [7] Pair formé : ${myId} ↔ ${otherUserId} (room: ${roomId})`);
        } else {
          console.log(`⏳ [8] Aucun pair trouvé pour ${myId}`);
          emitToUser(myId, "waitingForPair");
        }
      } catch (err) {
        console.error("❌ [9] Erreur requestPair:", err);
      }
    });

    // --- Messages ---
    socket.on("sendMessage", async (payload) => {
      console.log("💬 [10] sendMessage reçu :", payload);
      try {
        if (!payload?.receiverId || !payload?.text) {
          console.warn("⚠️ [10.1] Payload invalide :", payload);
          return;
        }

        const senderId = payload.senderId.toString();
        const receiverId = payload.receiverId.toString();
        const roomId =
          payload.roomId ||
          waitingUsers.get(senderId)?.currentRoom ||
          waitingUsers.get(receiverId)?.currentRoom;

        if (!roomId) {
          console.warn("⚠️ [10.2] Aucun roomId trouvé pour :", payload);
          return;
        }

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

        // Notification
        await Notification.create({
          userId: receiverId,
          senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        ioInstance.to(roomId).emit("newMessage", normalized);
        console.log(`📤 [10.3] Message envoyé de ${senderId} à ${receiverId} dans ${roomId}`);
      } catch (err) {
        console.error("❌ [10.4] Erreur sendMessage:", err);
      }
    });

    // --- Anonymat ---
    socket.on("requestAnonymity", ({ userId }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRequested", { senderId: userId });
      console.log(`🕶️ [11] Anonymity requested by ${userId}`);
    });

    socket.on("revealAnonymity", ({ userId, username, avatar }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRevealed", { senderId: userId, username, avatar });
      console.log(`🕶️ [12] Anonymity revealed by ${userId}`);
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

      console.log(`🔴 [13] Utilisateur déconnecté : ${uid}`);
      console.log("📉 [13.1] État actuel waitingUsers :", Array.from(waitingUsers.keys()));
    }
  });

  return ioInstance;
}

// --- Utilitaires ---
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
