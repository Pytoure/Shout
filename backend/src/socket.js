// Temps réel : présence, shouts en direct, notifications et chat « Me confier ».
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./models/User");
const ConfideMessage = require("./models/ConfideMessage");
const { allowedOrigins } = require("./config/env");
const { accountBlock } = require("./services/accountStatus");
const { presenceView } = require("./services/directMessages");

let io = null;

const onlineUsers = new Map(); // userId -> Set<socketId>
const visibleSockets = new Map(); // userId -> Set<socketId> des onglets au premier plan
const presenceHidden = new Set(); // comptes qui masquent leur présence (cache des réglages)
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
// L'utilisateur regarde l'app en ce moment (au moins un onglet visible) : pas besoin de push.
const isActive = (userId) => (visibleSockets.get(userId?.toString())?.size || 0) > 0;

function setVisible(userId, socketId, visible) {
  const before = isActive(userId);
  if (!visibleSockets.has(userId)) visibleSockets.set(userId, new Set());
  const set = visibleSockets.get(userId);
  visible ? set.add(socketId) : set.delete(socketId);
  if (!set.size) visibleSockets.delete(userId);
  const after = isActive(userId);
  if (before !== after) onPresenceChange(userId, after);
}

// « En ligne » = l'app est ouverte au premier plan. Les personnes qui regardent une conversation
// avec cet utilisateur (salle presence:<id>) sont prévenues aussitôt.
function onPresenceChange(userId, online) {
  const at = new Date();
  if (!online) User.updateOne({ _id: userId }, { $set: { lastSeenAt: at } }).catch((err) => console.error("❌ lastSeenAt:", err.message));
  if (io && !presenceHidden.has(userId)) io.to(`presence:${userId}`).emit("presence", { userId, online, lastSeenAt: online ? null : at });
}

/** Réglage de présence modifié : cache mis à jour et observateurs prévenus. */
function setPresencePrivacy(userId, showPresence) {
  const id = userId.toString();
  if (showPresence) presenceHidden.delete(id);
  else presenceHidden.add(id);
  if (!io) return;
  if (!showPresence) io.to(`presence:${id}`).emit("presence", { userId: id, hidden: true });
  else io.to(`presence:${id}`).emit("presence", { userId: id, online: isActive(id), lastSeenAt: null });
}

// À la connexion : les messages en attente sont désormais distribués sur un appareil (✓✓ gris).
async function markAllDelivered(userId) {
  const Conversation = require("./models/Conversation");
  const convs = await Conversation.find({ participants: userId, [`unread.${userId}`]: { $gt: 0 } }).select("participants").lean();
  if (!convs.length) return;
  const at = new Date();
  await Conversation.updateMany({ _id: { $in: convs.map((c) => c._id) } }, { $max: { [`deliveredAt.${userId}`]: at } });
  convs.forEach((c) => {
    const peer = c.participants.map(String).find((p) => p !== userId);
    if (peer) emitToUser(peer, "dm:delivered", { conversationId: c._id.toString(), deliveredAt: at });
  });
}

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

// Participants des conversations privées (cache mémoire pour l'indicateur de saisie).
const conversationCache = new Map();
async function conversationPeer(conversationId, userId) {
  if (typeof conversationId !== "string" || !/^[a-f0-9]{24}$/.test(conversationId)) return null;
  let participants = conversationCache.get(conversationId);
  if (!participants) {
    const conv = await require("./models/Conversation").findById(conversationId).select("participants").lean();
    if (!conv) return null;
    participants = conv.participants.map(String);
    conversationCache.set(conversationId, participants);
  }
  if (!participants.includes(userId)) return null;
  return participants.find((p) => p !== userId) || null;
}

// Les deux personnes ont révélé leur identité : on crée (ou retrouve) leur conversation privée
// et on y recopie l'échange, avec leur accord implicite (chacun a choisi de se révéler).
async function linkConversation(roomId, room) {
  const Conversation = require("./models/Conversation");
  const Message = require("./models/Message");
  const ConfideMessageModel = require("./models/ConfideMessage");
  const [a, b] = room.members;

  let conv = await Conversation.findOne({ participants: { $all: [a, b], $size: 2 } });
  if (!conv) conv = await Conversation.create({ participants: [a, b], status: "active", origin: "confide" });
  else if (conv.status === "request") {
    conv.status = "active";
    conv.requestedBy = null;
  }

  const history = await ConfideMessageModel.find({ roomId }).sort({ createdAt: 1 }).lean();
  if (history.length) {
    await Message.insertMany(
      history.map((m) => ({ conversation: conv._id, sender: m.senderId, text: m.text, createdAt: m.createdAt }))
    );
    const last = history[history.length - 1];
    conv.lastMessage = { text: last.text.slice(0, 140), sender: last.senderId, at: last.createdAt };
  }
  conv.hiddenFor = [];
  await conv.save();

  room.conversationId = conv._id.toString();
  room.members.forEach((m) => emitToUser(m, "confideLinked", { roomId, conversationId: room.conversationId }));
}

function mirrorToConversation(conversationId, senderId, text) {
  const Conversation = require("./models/Conversation");
  Conversation.findById(conversationId)
    .then((conv) => conv && require("./controllers/conversationController").appendMessage(conv, senderId, text, { notifyPush: false }))
    .catch((err) => console.error("❌ mirrorToConversation:", err.message));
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
      const user = await User.findById(id).select("_id username avatar gender status suspendedUntil privacy");
      if (!user || accountBlock(user)) return next(new Error("unauthorized"));
      if (user.privacy?.showPresence === false) presenceHidden.add(user._id.toString());
      else presenceHidden.delete(user._id.toString());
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
    setVisible(me.id, socket.id, socket.handshake.auth?.visible !== false);
    socket.on("presence", ({ visible } = {}) => setVisible(me.id, socket.id, Boolean(visible)));
    markAllDelivered(me.id).catch((err) => console.error("❌ markAllDelivered:", err.message));

    // Reprise d'une conversation en cours (rafraîchissement, reconnexion mobile).
    const currentRoom = roomOf(me.id);
    if (currentRoom) socket.join(currentRoom);

    // ---------------- Matching « Me confier » ----------------
    socket.on("requestPair", async (payload = {}) => {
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
        // Personnes bloquées dans un sens ou dans l'autre : jamais mises en relation.
        hidden: await require("./services/blocks").getHiddenUserIds(me.id).catch(() => new Set()),
      };

      // On privilégie la même émotion, puis n'importe quel profil compatible.
      const candidates = [...waitingQueue.values()].filter(
        (w) => w.userId !== me.id && isOnline(w.userId) && isCompatible(request, w) && !request.hidden.has(w.userId)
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

        // Identités révélées des deux côtés : la conversation continue aussi dans la messagerie.
        const room = activeRooms.get(roomId);
        if (room?.conversationId) mirrorToConversation(room.conversationId, me.id, normalized.text);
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
      if (room.revealed.size === 2 && !room.conversationId) {
        linkConversation(roomId, room).catch((err) => console.error("❌ linkConversation:", err.message));
      }
    });

    socket.on("leaveChat", ({ roomId } = {}) => {
      if (roomId && roomOf(me.id) === roomId) closeRoom(roomId, me.id);
    });

    // Signaler le pair anonyme : signalement + blocage + fin de la conversation.
    socket.on("reportPeer", async ({ roomId, reason } = {}, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        if (!roomId || roomOf(me.id) !== roomId) return reply({ ok: false });
        const peerId = peerOf(roomId, me.id);
        const Report = require("./models/Report");
        const User = require("./models/User");
        await Report.create({
          reporter: me.id,
          targetType: "user",
          targetId: peerId,
          targetUser: peerId,
          reason: Report.REASONS.includes(reason) ? reason : "other",
          details: "Signalé depuis « Tchatche »",
        }).catch((err) => {
          if (err.code !== 11000) throw err;
        });
        await User.updateOne({ _id: me.id }, { $addToSet: { blocked: peerId } });
        closeRoom(roomId, me.id);
        reply({ ok: true });
      } catch (err) {
        console.error("❌ reportPeer:", err.message);
        reply({ ok: false });
      }
    });

    // ---------------- Échos en direct sur un shout ----------------
    socket.on("watchShout", (shoutId) => typeof shoutId === "string" && socket.join(`shout:${shoutId}`));
    socket.on("watchPost", (postId) => typeof postId === "string" && /^[a-f0-9]{24}$/.test(postId) && socket.join(`post:${postId}`));
    socket.on("unwatchPost", (postId) => typeof postId === "string" && socket.leave(`post:${postId}`));
    socket.on("unwatchShout", (shoutId) => typeof shoutId === "string" && socket.leave(`shout:${shoutId}`));

    // ---------------- Cercles : salle temps réel, présence, saisie ----------------
    socket.on("circle:watch", async (circleId, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      if (typeof circleId !== "string" || !/^[a-f0-9]{24}$/.test(circleId)) return reply({ ok: false });
      const member = await require("./models/Circle").exists({ _id: circleId, status: "active", "members.user": me.id }).catch(() => null);
      if (!member) return reply({ ok: false });
      socket.join(`circle:${circleId}`);
      reply({ ok: true });
      emitCirclePresence(circleId);
    });
    socket.on("circle:unwatch", (circleId) => {
      if (typeof circleId !== "string") return;
      socket.leave(`circle:${circleId}`);
      emitCirclePresence(circleId);
    });
    socket.on("circle:typing", ({ circleId, isTyping, alias } = {}) => {
      if (typeof circleId !== "string" || !socket.rooms.has(`circle:${circleId}`)) return;
      socket.to(`circle:${circleId}`).emit("circle:typing", {
        circleId,
        isTyping: Boolean(isTyping),
        // Cercle anonyme : le client envoie son numéro de membre et pas son pseudo.
        name: Number.isInteger(alias) ? null : me.username,
        alias: Number.isInteger(alias) ? alias : null,
        key: socket.id,
      });
    });

    // ---------------- Messagerie directe : saisie en cours ----------------
    socket.on("dm:typing", async ({ conversationId, isTyping } = {}) => {
      const otherId = await conversationPeer(conversationId, me.id);
      if (otherId) emitToUser(otherId, "dm:typing", { conversationId, isTyping: !!isTyping });
    });

    // Message reçu par l'appareil : la personne qui l'a envoyé voit ✓✓.
    socket.on("dm:delivered", async ({ conversationId } = {}) => {
      try {
        const otherId = await conversationPeer(conversationId, me.id);
        if (!otherId) return;
        const at = new Date();
        await require("./models/Conversation").updateOne({ _id: conversationId }, { $max: { [`deliveredAt.${me.id}`]: at } });
        emitToUser(otherId, "dm:delivered", { conversationId, deliveredAt: at });
      } catch (err) {
        console.error("❌ dm:delivered:", err.message);
      }
    });

    // Présence de l'autre personne d'une conversation (« en ligne », « vu·e à … »).
    socket.on("presence:watch", async ({ conversationId } = {}, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        const otherId = await conversationPeer(conversationId, me.id);
        if (!otherId) return reply({ ok: false });
        const users = await User.find({ _id: { $in: [me.id, otherId] } }).select("privacy lastSeenAt").lean();
        const byId = Object.fromEntries(users.map((u) => [u._id.toString(), u]));
        const view = presenceView(byId[me.id], byId[otherId], { online: isActive(otherId), lastSeenAt: byId[otherId]?.lastSeenAt });
        if (view) socket.join(`presence:${otherId}`);
        reply({ ok: true, userId: otherId, presence: view });
      } catch (err) {
        console.error("❌ presence:watch:", err.message);
        reply({ ok: false });
      }
    });
    socket.on("presence:unwatch", ({ userId } = {}) => typeof userId === "string" && socket.leave(`presence:${userId}`));

    // Présence des cercles : recalculée quand l'onglet se ferme.
    socket.on("disconnecting", () => {
      const circles = [...socket.rooms].filter((r) => r.startsWith("circle:")).map((r) => r.slice(7));
      setTimeout(() => circles.forEach(emitCirclePresence), 0);
    });

    // ---------------- Déconnexion ----------------
    socket.on("disconnect", () => {
      setVisible(me.id, socket.id, false);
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

/** Nombre de personnes (et non d'onglets) présentes dans un cercle. */
function circleOnline(circleId) {
  if (!io) return 0;
  const sockets = io.sockets.adapter.rooms.get(`circle:${circleId}`);
  if (!sockets) return 0;
  const users = new Set();
  for (const sid of sockets) {
    const s = io.sockets.sockets.get(sid);
    if (s?.user) users.add(s.user.id);
  }
  return users.size;
}

function emitCirclePresence(circleId) {
  if (io) io.to(`circle:${circleId}`).emit("circle:presence", { circleId, online: circleOnline(circleId) });
}

/** Coupe toutes les connexions temps réel d'un compte (suspension). */
function disconnectUser(userId) {
  if (io) io.in(`user:${userId}`).disconnectSockets(true);
}

/** Instantané temps réel pour la console admin. */
function realtimeStats() {
  const emotions = {};
  for (const w of waitingQueue.values()) emotions[w.emotion || "autre"] = (emotions[w.emotion || "autre"] || 0) + 1;
  const waits = [...waitingQueue.values()].map((w) => Date.now() - (w.since || Date.now()));
  return {
    online: onlineUsers.size,
    foreground: visibleSockets.size,
    sockets: io ? io.engine.clientsCount : 0,
    circlesLive: io ? [...io.sockets.adapter.rooms.keys()].filter((r) => r.startsWith("circle:")).length : 0,
    confide: {
      waiting: waitingQueue.size,
      rooms: activeRooms.size,
      longestWaitSec: waits.length ? Math.round(Math.max(...waits) / 1000) : 0,
      waitingByEmotion: emotions,
    },
  };
}

module.exports = { initializeSocket, getIo, emitToUser, isOnline, isActive, setPresencePrivacy, isRoomMember, getRoom, disconnectUser, realtimeStats, circleOnline };
