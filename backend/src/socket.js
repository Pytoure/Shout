const { Server } = require("socket.io");
const Notification = require("./models/Notification");
const ConfideMessage = require("./models/ConfideMessage");

let ioInstance = null;

// 🌐 Maps utilisateurs
const onlineUsers = new Map(); // userId -> Set<socketId>
const waitingUsers = new Map(); // userId -> { socketIds, userId, username, emotion, gender, preferredGender, currentRoom }

/**
 * Helper pour convertir n'importe quel ID utilisateur en string
 * @param {any} id 
 * @returns {string}
 */
function toUserId(id) {
  if (!id) throw new Error("ID utilisateur invalide");
  return id.toString();
}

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
    console.log("🟢 Nouveau client connecté :", socket.id);

    // 🔹 Helper pour émettre vers tous les sockets d’un utilisateur
    const emitToUser = (userId, event, data) => {
      const uid = toUserId(userId);
      const sockets = onlineUsers.get(uid);
      if (sockets) {
        for (const sid of sockets) {
          ioInstance.to(sid).emit(event, data);
        }
      } else {
        console.warn(`⚠️ [emitToUser] Aucun socket trouvé pour user ${uid}`);
      }
    };

    // --- Connexion utilisateur ---
    socket.on("userConnected", (user) => {
      if (!user || !user._id) {
        console.warn("⚠️ userConnected appelé sans _id :", user);
        return;
      }

      const userId = toUserId(user._id);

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

      console.log(`✅ Utilisateur ${userId} connecté (${user.username || "Anonyme"})`);
      console.log("📊 Utilisateurs en ligne :", Array.from(onlineUsers.keys()));
      console.log("📋 waitingUsers :", Array.from(waitingUsers.keys()));
    });

    // --- Demande de pair ---
    socket.on("requestPair", async (payload) => {
      if (!payload?.userId) {
        console.warn("⚠️ requestPair appelé sans userId");
        return;
      }

      const myId = toUserId(payload.userId);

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

        // Émet les confirmations **une seule fois par utilisateur**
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
        console.log(`⏳ Aucun pair trouvé pour ${myId}`);
        emitToUser(myId, "waitingForPair");
      }
    });

    // --- Messages ---
    socket.on("sendMessage", async (payload) => {
      try {
        if (!payload?.receiverId || !payload?.text) {
          console.warn("⚠️ sendMessage payload invalide :", payload);
          return;
        }

        const senderId = toUserId(payload.senderId);
        const receiverId = toUserId(payload.receiverId);
        const roomId =
          payload.roomId ||
          waitingUsers.get(senderId)?.currentRoom ||
          waitingUsers.get(receiverId)?.currentRoom;

        if (!roomId) {
          console.warn("⚠️ Aucun roomId trouvé pour :", payload);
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

        await Notification.create({
          userId: receiverId,
          senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        ioInstance.to(roomId).emit("newMessage", normalized);
      } catch (err) {
        console.error("❌ Erreur sendMessage:", err);
      }
    });

    // --- Anonymat ---
    socket.on("requestAnonymity", ({ userId }) => {
      const uid = toUserId(userId);
      const user = waitingUsers.get(uid);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRequested", { senderId: uid });
    });

    socket.on("revealAnonymity", ({ userId, username, avatar }) => {
      const uid = toUserId(userId);
      const user = waitingUsers.get(uid);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRevealed", { senderId: uid, username, avatar });
    });

    // --- Déconnexion ---
    socket.on("userDisconnected", (userId) => handleDisconnect(userId, socket.id));
    socket.on("disconnect", () => handleDisconnect(null, socket.id));

    function handleDisconnect(userIdParam, socketId) {
      const uid =
        userIdParam ? toUserId(userIdParam) :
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

      console.log(`🔴 Utilisateur déconnecté : ${uid}`);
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
