// Temps réel : présence, shouts en direct, notifications et chat « Me confier ».
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./models/User");
const ConfideMessage = require("./models/ConfideMessage");
const { allowedOrigins } = require("./config/env");

let io = null;

const onlineUsers = new Map(); // userId -> Set<socketId>
const waitingQueue = new Map(); // userId -> { userId, gender, preferredGender, emotion, since }
const activeRooms = new Map(); // roomId -> { members: [idA, idB], emotion, revealed: Set<userId> }
const userRoom = new Map(); // userId -> roomId

const roomOf = (userId) => userRoom.get(userId) || null;
const peerOf = (roomId, userId) => activeRooms.get(roomId)?.members.find((m) => m !== userId) || null;

function emitToUser(userId, event, data) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, data);
}

const isOnline = (userId) => onlineUsers.has(userId?.toString());

const isCompatible = (a, b) => {
  const genderOk =
    (a.preferredGender === "any" || a.preferredGender === b.gender) &&
    (b.preferredGender === "any" || b.preferredGender === a.gender);
  return genderOk;
};

// Ferme une conversation et prévient l'autre participant.
function closeRoom(roomId, leaverId) {
  const room = activeRooms.get(roomId);
  if (!room) return;
  activeRooms.delete(roomId);
  room.members.forEach((m) => {
    userRoom.delete(m);
    io.in(`user:${m}`).socketsLeave(roomId);
    if (m !== leaverId) emitToUser(m, "peerLeft", { roomId });
  });
}

function initializeSocket(server) {
  if (io) return io;

  io = new Server(server, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"], credentials: true },
  });

  // Authentification par JWT transmis dans le handshake.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("unauthorized"));
      const { id } = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(id).select("_id username avatar gender");
      if (!user) return next(new Error("unauthorized"));
      socket.user = {
        id: user._id.toString(),
        username: user.username,
        avatar: user.avatar,
        gender: user.gender || "autre",
      };
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const me = socket.user;
    socket.join(`user:${me.id}`);
    if (!onlineUsers.has(me.id)) onlineUsers.set(me.id, new Set());
    onlineUsers.get(me.id).add(socket.id);

    // Reprise d'une conversation en cours (rafraîchissement, reconnexion mobile).
    const currentRoom = roomOf(me.id);
    if (currentRoom) socket.join(currentRoom);

    // ---------------- Matching « Me confier » ----------------
    socket.on("requestPair", (payload = {}) => {
      const existing = roomOf(me.id);
      if (existing) {
        const room = activeRooms.get(existing);
        return socket.emit("pairConfirmed", { roomId: existing, emotion: room.emotion });
      }

      const request = {
        userId: me.id,
        gender: me.gender,
        preferredGender: ["homme", "femme", "autre"].includes(payload.preferredGender)
          ? payload.preferredGender
          : "any",
        emotion: typeof payload.emotion === "string" ? payload.emotion.slice(0, 30) : null,
        since: Date.now(),
      };

      // On privilégie la même émotion, puis n'importe quel profil compatible.
      const candidates = [...waitingQueue.values()].filter(
        (w) => w.userId !== me.id && isOnline(w.userId) && isCompatible(request, w)
      );
      const match =
        candidates.find((w) => request.emotion && w.emotion === request.emotion) || candidates[0];

      if (!match) {
        waitingQueue.set(me.id, request);
        return socket.emit("waitingForPair");
      }

      waitingQueue.delete(match.userId);
      waitingQueue.delete(me.id);

      const roomId = `confide_${[me.id, match.userId].sort().join("_")}_${Date.now().toString(36)}`;
      const emotion = match.emotion || request.emotion;
      activeRooms.set(roomId, { members: [me.id, match.userId], emotion, revealed: new Set() });
      [me.id, match.userId].forEach((uid) => {
        userRoom.set(uid, roomId);
        io.in(`user:${uid}`).socketsJoin(roomId);
        emitToUser(uid, "pairConfirmed", { roomId, emotion });
      });
    });

    socket.on("cancelPair", () => waitingQueue.delete(me.id));

    // ---------------- Messages ----------------
    socket.on("sendMessage", async (payload = {}, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        const roomId = roomOf(me.id);
        const text = typeof payload.text === "string" ? payload.text.trim() : "";
        if (!roomId || roomId !== payload.roomId) return reply({ ok: false, error: "Conversation terminée" });
        if (!text) return reply({ ok: false, error: "Message vide" });

        const receiverId = peerOf(roomId, me.id);
        const message = await ConfideMessage.create({
          roomId,
          senderId: me.id,
          receiverId,
          text: text.slice(0, 1000),
        });

        const normalized = {
          _id: message._id.toString(),
          clientId: payload.clientId || null,
          roomId,
          text: message.text,
          senderId: me.id,
          createdAt: message.createdAt,
        };
        socket.to(roomId).emit("newMessage", normalized);
        reply({ ok: true, message: normalized });
      } catch (err) {
        console.error("❌ sendMessage:", err.message);
        reply({ ok: false, error: "Impossible d'envoyer le message" });
      }
    });

    socket.on("typing", ({ roomId, isTyping } = {}) => {
      if (!roomId || roomOf(me.id) !== roomId) return;
      socket.to(roomId).emit("peerTyping", { roomId, isTyping: !!isTyping });
    });

    // ---------------- Anonymat ----------------
    socket.on("revealIdentity", ({ roomId } = {}) => {
      const room = activeRooms.get(roomId);
      if (!room || roomOf(me.id) !== roomId) return;
      room.revealed.add(me.id);
      socket.to(roomId).emit("identityRevealed", {
        roomId,
        user: { id: me.id, username: me.username, avatar: me.avatar },
      });
    });

    socket.on("leaveChat", ({ roomId } = {}) => {
      if (roomId && roomOf(me.id) === roomId) closeRoom(roomId, me.id);
    });

    // ---------------- Déconnexion ----------------
    socket.on("disconnect", () => {
      const sockets = onlineUsers.get(me.id);
      if (!sockets) return;
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(me.id);
        waitingQueue.delete(me.id);
        // On laisse 2 minutes pour revenir (réseau mobile instable) avant de fermer la conversation.
        const roomId = roomOf(me.id);
        if (roomId) {
          setTimeout(() => {
            if (!isOnline(me.id) && roomOf(me.id) === roomId) closeRoom(roomId, me.id);
          }, 2 * 60 * 1000).unref();
        }
      }
    });
  });

  return io;
}

function getIo() {
  if (!io) throw new Error("Socket.IO non initialisé.");
  return io;
}

const isRoomMember = (roomId, userId) => !!activeRooms.get(roomId)?.members.includes(userId);
const getRoom = (roomId) => activeRooms.get(roomId) || null;

module.exports = { initializeSocket, getIo, emitToUser, isOnline, isRoomMember, getRoom };
