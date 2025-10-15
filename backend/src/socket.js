// backend/src/socket.js
const { Server } = require("socket.io");
const Notification = require("./models/Notification");

let ioInstance = null;

// userId -> socketId
const onlineUsers = new Map();

// userId -> { socketId, userId, username, emotion, gender, preferredGender }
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
      onlineUsers.set(userId, socket.id);

      // Stocker également le genre si fourni pour le matching
      waitingUsers.set(userId, {
        socketId: socket.id,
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
        if (!payload || !payload.userId) return;
        const myId = payload.userId.toString();

        // 🔁 Mise à jour des infos utilisateur
        waitingUsers.set(myId, {
          socketId: socket.id,
          userId: myId,
          username: payload.username || "Anonyme",
          emotion: payload.emotion || null,
          gender: payload.gender || "any",
          preferredGender: payload.preferredGender || "any",
        });

        // 🔍 Recherche d’un autre utilisateur en attente ET en ligne
        let matched = null;
        for (let [id, w] of waitingUsers.entries()) {
          if (id === myId) continue;

          // ✅ L'autre utilisateur doit être en ligne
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
          const otherSocketId = matched.socketId;
          const otherUserId = matched.userId;

          // 🔔 Notification du pair
          await Notification.create({
            userId: otherUserId,
            senderId: myId,
            type: "pair_request",
            content: `${payload.username || "Quelqu’un"} souhaite se confier à toi.`,
          });

          ioInstance.to(otherSocketId).emit("newNotification", {
            type: "pair_request",
            message: `${payload.username || "Quelqu’un"} souhaite se confier à toi.`,
            senderId: myId,
          });

          // 🔁 Notifier les deux côtés du matching
          ioInstance.to(otherSocketId).emit("incomingPairRequest", {
            sender: { id: myId, username: payload.username || "Anonyme", emotion: payload.emotion },
          });
          socket.emit("pairRequestDelivered", {
            target: { id: otherUserId, name: matched.username || "Anonyme" },
          });

          // 🧹 Supprimer de la liste d’attente
          waitingUsers.delete(otherUserId);
          waitingUsers.delete(myId);
        } else {
          socket.emit("waitingForPair");
        }
      } catch (err) {
        console.error("❌ socket.requestPair error:", err);
      }
    });

    // -------------------- Réponse à une demande --------------------
    socket.on("respondPair", async (payload) => {
      try {
        if (!payload?.senderId) return;
        const { responderId, senderId, accept, responderName, responderAvatar } = payload;
        const senderSocketId = onlineUsers.get(senderId.toString());
        if (!senderSocketId) return;

        // 🔁 Notification de la réponse
        ioInstance.to(senderSocketId).emit("pairResponse", {
          accepted: !!accept,
          pair: accept
            ? { id: responderId, name: responderName || "Anonyme", avatar: responderAvatar || null }
            : null,
        });

        await Notification.create({
          userId: senderId,
          senderId: responderId,
          type: accept ? "pair_accepted" : "pair_refused",
          content: accept
            ? `${responderName || "Quelqu’un"} a accepté de te parler.`
            : `${responderName || "Quelqu’un"} a refusé ta demande.`,
        });

        ioInstance.to(senderSocketId).emit("newNotification", {
          type: accept ? "pair_accepted" : "pair_refused",
          message: accept
            ? `${responderName || "Quelqu’un"} a accepté de te parler.`
            : `${responderName || "Quelqu’un"} a refusé ta demande.`,
          senderId: responderId,
        });

        if (accept) {
          const responderSocketId = onlineUsers.get(responderId.toString());
          const roomId = `${senderId}_${responderId}_${Date.now()}`;

          socket.join(roomId);
          if (responderSocketId) ioInstance.sockets.sockets.get(responderSocketId)?.join(roomId);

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
    socket.on("sendMessage", async (payload) => {
      try {
        if (!payload?.receiverId) return;
        const toSocketId = onlineUsers.get(payload.receiverId.toString());

        await Notification.create({
          userId: payload.receiverId,
          senderId: payload.senderId,
          type: "message",
          content: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
        });

        if (toSocketId)
          ioInstance.to(toSocketId).emit("newNotification", {
            type: "message",
            message: `${payload.senderName || "Quelqu’un"} t’a envoyé un message.`,
            senderId: payload.senderId,
          });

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
