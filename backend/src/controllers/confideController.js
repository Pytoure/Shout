const mongoose = require("mongoose");
const ConfideMessage = require("../models/ConfideMessage");
const User = require("../models/User");
const { getIo, getOnlineUsers } = require("../socket");

// Durée max pour qu'une demande reste en pending (ms)
const PENDING_TIMEOUT = 5 * 60 * 1000;

// -------------------- UTIL --------------------
const normalizeMessage = (msg, userId) => ({
  _id: msg._id,
  text: msg.text,
  sender: msg.senderId._id?.toString() === userId ? "me" : "peer",
  createdAt: msg.createdAt,
  anonymityRequested: msg.anonymityRequested || false,
  anonymityRevealed: msg.anonymityRevealed || false,
  roomId: msg.roomId || null,
});

// -------------------- PENDING CLEANUP --------------------
const cleanupPendingRequests = async () => {
  const now = Date.now();
  const expiredUsers = await User.find({
    pendingRequest: { $ne: null },
    pendingRequestCreatedAt: { $lt: now - PENDING_TIMEOUT },
  });
  for (const user of expiredUsers) {
    user.pendingRequest = null;
    user.pendingRequestAccepted = false;
    user.pendingRequestRefused = true;
    await user.save();
    console.log(`⏱ Pending request expired for user ${user._id}`);
  }
};

// -------------------- CONNECT TO PAIR --------------------
exports.connectToPair = async (req, res) => {
  try {
    await cleanupPendingRequests();

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { emotion, preferredGender } = req.body;
    const userId = req.user.id;

    if (!emotion || !preferredGender)
      return res.status(400).json({ success: false, message: "Émotion ou genre manquant." });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: "Utilisateur introuvable." });
    if (user.pendingRequest) return res.status(400).json({ success: false, message: "Demande déjà en attente." });

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};

    const pair = await User.findOne({
      _id: { $ne: userId },
      pendingRequest: null,
      isOnline: true,
      ...genderFilter,
    });

    if (!pair) return res.status(200).json({ success: false, message: "Aucun pair disponible." });

    pair.pendingRequest = userId;
    pair.pendingRequestCreatedAt = Date.now();
    pair.pendingRequestAccepted = false;
    pair.pendingRequestRefused = false;
    await pair.save();

    // Notifier le pair via socket
    (onlineUsers.get(pair._id.toString()) || []).forEach((sid) =>
      io.to(sid).emit("newPairRequest", {
        senderId: userId,
        senderName: user.username,
        senderAvatar: user.avatar,
        emotion,
      })
    );

    res.status(200).json({
      success: true,
      message: "Demande envoyée.",
      pair: {
        user1Id: userId,
        user2Id: pair._id,
        username: pair.username,
        avatar: pair.avatar,
        roomId: null,
      },
    });
  } catch (error) {
    console.error("🔥 connectToPair error:", error);
    res.status(500).json({ success: false, message: "Erreur lors de la recherche du pair." });
  }
};

// -------------------- RESPOND TO PAIR REQUEST --------------------
exports.respondToRequest = async (req, res) => {
  try {
    await cleanupPendingRequests();

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { senderId, accept } = req.body;
    const currentUser = await User.findById(req.user.id);

    if (!currentUser || !currentUser.pendingRequest || currentUser.pendingRequest.toString() !== senderId)
      return res.status(400).json({ success: false, message: "Aucune demande correspondante." });

    const sender = await User.findById(senderId);
    if (!sender) {
      currentUser.pendingRequest = null;
      await currentUser.save();
      return res.status(404).json({ success: false, message: "Expéditeur introuvable." });
    }

    currentUser.pendingRequestAccepted = accept;
    currentUser.pendingRequestRefused = !accept;
    currentUser.pendingRequest = null;
    await currentUser.save();

    (onlineUsers.get(senderId.toString()) || []).forEach((sid) =>
      io.to(sid).emit("pairRequestResponded", { accepted: !!accept })
    );

    if (!accept) return res.json({ success: true, message: "Demande refusée." });

    // Création automatique du roomId
    const roomId = `${senderId}_${currentUser._id}_${Date.now()}`;

    (onlineUsers.get(senderId.toString()) || []).forEach((sid) =>
      io.to(sid).emit("pairConfirmed", {
        pair: {
          user1Id: sender._id,
          user2Id: currentUser._id,
          username: sender.username,
          avatar: sender.avatar,
          roomId,
        },
      })
    );
    (onlineUsers.get(currentUser._id.toString()) || []).forEach((sid) =>
      io.to(sid).emit("pairConfirmed", {
        pair: {
          user1Id: currentUser._id,
          user2Id: sender._id,
          username: currentUser.username,
          avatar: currentUser.avatar,
          roomId,
        },
      })
    );

    res.json({
      success: true,
      message: "Demande acceptée.",
      pair: {
        user1Id: sender._id,
        user2Id: currentUser._id,
        username: sender.username,
        avatar: sender.avatar,
        roomId,
      },
    });
  } catch (error) {
    console.error("🔥 respondToRequest error:", error);
    res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};

// -------------------- SEND MESSAGE --------------------
exports.sendMessage = async (req, res) => {
  try {
    const { receiverId, text, anonymityRequested, roomId } = req.body;
    const senderId = req.user.id;

    if (!receiverId || !text?.trim())
      return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });

    const message = new ConfideMessage({ senderId, receiverId, text, anonymityRequested: !!anonymityRequested, roomId: roomId || null });
    await message.save();

    const normalizedMsg = normalizeMessage(message, senderId);
    const io = getIo();
    const onlineUsers = getOnlineUsers();

    [...(onlineUsers.get(senderId.toString()) || []), ...(onlineUsers.get(receiverId.toString()) || [])]
      .forEach((sid) => io.to(sid).emit("newMessage", normalizedMsg));

    res.status(201).json({ success: true, message: normalizedMsg });
  } catch (error) {
    console.error("🔥 sendMessage error:", error);
    res.status(500).json({ success: false, message: "Erreur lors de l'envoi du message." });
  }
};

// -------------------- ANONYMITY --------------------
exports.requestAnonymity = async (req, res) => {
  try {
    const userId = req.user.id;
    const { pairId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    user.isAnonymous = true;
    await user.save();

    (getOnlineUsers().get(pairId) || []).forEach((sid) =>
      getIo().to(sid).emit("anonymityRequested", { senderId: userId, senderName: user.username })
    );

    res.json({ success: true, message: "Anonymat activé." });
  } catch (error) {
    console.error("🔥 requestAnonymity error:", error);
    res.status(500).json({ message: "Erreur lors de la demande d’anonymat." });
  }
};

exports.revealAnonymity = async (req, res) => {
  try {
    const userId = req.user.id;
    const { pairId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    user.isAnonymous = false;
    await user.save();

    (getOnlineUsers().get(pairId) || []).forEach((sid) =>
      getIo().to(sid).emit("anonymityRevealed", {
        senderId: userId,
        senderName: user.username,
        senderAvatar: user.avatar || null,
      })
    );

    res.json({ success: true, message: "Anonymat levé.", senderName: user.username, senderAvatar: user.avatar || null });
  } catch (error) {
    console.error("🔥 revealAnonymity error:", error);
    res.status(500).json({ message: "Erreur lors de la levée de l’anonymat." });
  }
};

// -------------------- GET MESSAGES --------------------
exports.getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { pairId } = req.params;
    if (!pairId) return res.status(400).json({ message: "Paramètre pairId manquant." });

    const messages = await ConfideMessage.find({
      $or: [
        { senderId: userId, receiverId: pairId },
        { senderId: pairId, receiverId: userId },
      ],
    }).sort({ createdAt: 1 }).populate("senderId", "username");

    res.json(messages.map((m) => normalizeMessage(m, userId)));
  } catch (err) {
    console.error("🔥 getMessages error:", err);
    res.status(500).json({ message: "Erreur lors de la récupération des messages." });
  }
};
