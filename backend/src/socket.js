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
        for (const sid of sockets) ioInstance.to(sid).emit(event, data);
      }
    };

    // ---------------- USER CONNECT ----------------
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

    // ---------------- REQUEST PAIR ----------------
    socket.on("requestPair", async (payload) => {
      try {
        const myId = payload.userId.toString();

        // Update / create waiting user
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

        // Find a match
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

          // Update rooms
          waitingUsers.get(myId).currentRoom = roomId;
          waitingUsers.get(otherUserId).currentRoom = roomId;

          // Join sockets to room
          [...onlineUsers.get(myId), ...onlineUsers.get(otherUserId)].forEach((sid) => {
            ioInstance.sockets.sockets.get(sid)?.join(roomId);
          });

          // Emit pairConfirmed
          [myId, otherUserId].forEach((uid) => {
            emitToUser(uid, "pairConfirmed", {
              pair: {
                user1Id: myId,
                user2Id: otherUserId,
                username: waitingUsers.get(uid).username,
                avatar: waitingUsers.get(uid).avatar || null,
                roomId,
              },
            });
          });

          console.log(`🔗 Pair formé : ${myId} ↔ ${otherUserId} (room: ${roomId})`);
        } else {
          emitToUser(myId, "waitingForPair");
        }
      } catch (err) {
        console.error("❌ requestPair error:", err);
      }
    });

    // ---------------- SEND MESSAGE ----------------
    socket.on("sendMessage", async (payload) => {
      try {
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
          roomId,
        };

        // Emit to room
        ioInstance.to(roomId).emit("newMessage", normalized);
      } catch (err) {
        console.error("❌ sendMessage error:", err);
      }
    });

    // ---------------- ANONYMITY ----------------
    socket.on("requestAnonymity", ({ userId }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRequested", { senderId: userId });
    });

    socket.on("revealAnonymity", ({ userId, username, avatar }) => {
      const user = waitingUsers.get(userId);
      if (!user || !user.currentRoom) return;
      ioInstance.to(user.currentRoom).emit("anonymityRevealed", { senderId: userId, username, avatar });
    });

    // ---------------- DISCONNECT ----------------
    socket.on("disconnect", () => handleDisconnect(socket.id));

    function handleDisconnect(socketId) {
      const uid = Array.from(onlineUsers.keys()).find((k) => onlineUsers.get(k).has(socketId));
      if (!uid) return;

      const sockets = onlineUsers.get(uid);
      sockets.delete(socketId);
      if (sockets.size === 0) {
        onlineUsers.delete(uid);
        waitingUsers.delete(uid);
      }
      console.log(`🔴 Utilisateur déconnecté : ${uid}`);
    }
  });

  return ioInstance;
}

function getIo() {
  if (!ioInstance) throw new Error("Socket.IO non initialisé");
  return ioInstance;
}

function getOnlineUsers() {
  return onlineUsers;
}

module.exports = { initializeSocket, getIo, getOnlineUsers };
