const ConfideMessage = require("../models/ConfideMessage");
const User = require("../models/User");
const { getIo, getOnlineUsers } = require("../socket");

const normalizeMessage = (msg, userId) => ({
  _id: msg._id,
  text: msg.text,
  sender: msg.senderId.toString() === userId ? "me" : "peer",
  createdAt: msg.createdAt,
  anonymityRequested: msg.anonymityRequested || false,
  anonymityRevealed: msg.anonymityRevealed || false,
  roomId: msg.roomId || null,
});

exports.sendMessage = async (req, res) => {
  try {
    const { receiverId, text, anonymityRequested, roomId } = req.body;
    const senderId = req.user.id;
    if (!receiverId || !text?.trim()) return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });

    const message = await ConfideMessage.create({
      senderId,
      receiverId,
      text,
      anonymityRequested: !!anonymityRequested,
      roomId: roomId || null,
    });

    const normalized = normalizeMessage(message, senderId);
    const io = getIo();

    // Emit via room si disponible
    const room = roomId || `${senderId}_${receiverId}`;
    io.to(room).emit("newMessage", normalized);

    res.status(201).json({ success: true, message: normalized });
  } catch (err) {
    console.error("sendMessage error:", err);
    res.status(500).json({ success: false, message: "Erreur lors de l'envoi du message." });
  }
};

exports.requestAnonymity = async (req, res) => {
  try {
    const userId = req.user.id;
    const { pairId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    user.isAnonymous = true;
    await user.save();

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const pairSockets = onlineUsers.get(pairId);
    if (pairSockets) io.to(pairSockets.values().next().value).emit("anonymityRequested", { senderId: userId });

    res.json({ success: true, message: "Anonymat activé." });
  } catch (err) {
    console.error(err);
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

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const pairSockets = onlineUsers.get(pairId);
    if (pairSockets) io.to(pairSockets.values().next().value).emit("anonymityRevealed", {
      senderId: userId,
      senderName: user.username,
      senderAvatar: user.avatar || null,
    });

    res.json({ success: true, message: "Anonymat levé.", senderName: user.username, senderAvatar: user.avatar || null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur lors de la levée de l’anonymat." });
  }
};
