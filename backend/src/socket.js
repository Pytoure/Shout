// server-side socket (corrigé)
// Remplace ton fichier existant par celui-ci

const { Server } = require("socket.io");
const Notification = require("./models/Notification");
const ConfideMessage = require("./models/ConfideMessage");

let ioInstance = null;

// Maps utilisateurs
const onlineUsers = new Map(); // userId -> Set<socketId>
const waitingUsers = new Map(); // userId -> { socketIds, userId, username, emotion, gender, preferredGender, currentRoom }

function initializeSocket(server) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(server, {
    cors: {
      origin: [process.env.FRONTEND_URL || "http://localhost:3000"],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance.on("connection", (socket) => {
    console.log("🟢 Nouveau client connecté :", socket.id);

    const emitToUser = (userId, event, data) => {
      const sockets = onlineUsers.get(userId?.toString());
      if (sockets) {
        for (const sid of sockets) {
          ioInstance.to(sid).emit(event, data);
        }
      } else {
        // optional: log if user offline
        console.log(`ℹ️ emitToUser: aucun socket connecté pour ${userId}`);
      }
    };

    // --- Connexion utilisateur ---
    socket.on("userConnected", (user) => {
      if (!user?.id) {
        console.warn("⚠️ userConnected sans id reçu");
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
        currentRoom: waitingUsers.get(userId)?.currentRoom || null,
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
        currentRoom: waitingUsers.get(myId)?.currentRoom || null,
      });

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

        // join room for all sockets of each user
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
        if (!payload?.receiverId || !payload?.text) {
          console.warn("⚠️ sendMessage payload invalide:", payload);
          return;
        }

        // assurez-vous d'accepter senderId ou fallback
        const senderIdRaw = payload.senderId || payload.userId || payload.sender;
        if (!senderIdRaw) {
          console.warn("⚠️ sendMessage : senderId manquant");
          return;
        }
        const senderId = senderIdRaw.toString();
        const receiverId = payload.receiverId.toString();

        // déterminer roomId
        const roomId =
          payload.roomId ||
          waitingUsers.get(senderId)?.currentRoom ||
          waitingUsers.get(receiverId)?.currentRoom;

        if (!roomId) {
          console.warn("⚠️ sendMessage : roomId introuvable pour payload:", payload);
          return;
        }

        // create message in db
        const message = await ConfideMessage.create({
          senderId,
          receiverId,
          text: payload.text,
          anonymityRequested: payload.anonymityRequested || false,
          roomId,
        });

        // normalized => expose senderId + senderName (client choisira me/peer)
        const normalized = {
          _id: message._id,
          text: message.text,
          senderId: message.senderId.toString(),
          senderName: payload.senderName || undefined,
          createdAt: message.createdAt,
          anonymityRequested: message.anonymityRequested,
          anonymityRevealed: message.anonymityRevealed,
          roomId: message.roomId,
        };

        // create notification DB entry
        await Notification.create({
          userId: receiverId,
          senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        // Emit to room EXCLUDING the sender socket (so emitter doesn't receive duplicate/newMessage)
        socket.to(roomId).emit("newMessage", normalized);

        // Optionally emit a targeted notification event to the receiver sockets (useful for NotificationContext)
        emitToUser(receiverId, "notification", {
          _id: `notif-${Date.now()}`,
          type: "message",
          sender: { _id: senderId, username: payload.senderName || "Quelqu’un" },
          content: normalized.text,
          payload: { link: `/chat/${roomId}` },
          createdAt: new Date().toISOString(),
        });

        console.log(`📤 Message sauvegardé et broadcast (excl. émetteur) : ${senderId} -> ${receiverId} (${roomId})`);
      } catch (err) {
        console.error("❌ Erreur sendMessage:", err);
      }
    });

    // --- Anonymat (on accepte senderId aligné client) ---
    socket.on("requestAnonymity", ({ senderId, senderName, receiverId }) => {
      try {
        const sid = senderId || senderId === 0 ? senderId.toString() : null;
        const room = waitingUsers.get(sid)?.currentRoom || waitingUsers.get(receiverId)?.currentRoom;
        if (!room) {
          console.warn("⚠️ requestAnonymity : room introuvable", { senderId, receiverId });
          return;
        }
        ioInstance.to(room).emit("anonymityRequested", { senderId: sid, senderName, receiverId });
        console.log(`🕶️ anonymityRequested by ${sid} in ${room}`);
      } catch (e) {
        console.error("❌ requestAnonymity error:", e);
      }
    });

    socket.on("revealAnonymity", ({ senderId, senderName, senderAvatar, receiverId }) => {
      try {
        const sid = senderId || senderId === 0 ? senderId.toString() : null;
        const room = waitingUsers.get(sid)?.currentRoom || waitingUsers.get(receiverId)?.currentRoom;
        if (!room) {
          console.warn("⚠️ revealAnonymity : room introuvable", { senderId, receiverId });
          return;
        }
        ioInstance.to(room).emit("anonymityRevealed", {
          senderId: sid,
          senderName: senderName || undefined,
          senderAvatar: senderAvatar || undefined,
          receiverId,
        });
        console.log(`🕶️ anonymityRevealed by ${sid} in ${room}`);
      } catch (e) {
        console.error("❌ revealAnonymity error:", e);
      }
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
      console.log(`🔴 Utilisateur déconnecté : ${uid} (socket ${socketId})`);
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
