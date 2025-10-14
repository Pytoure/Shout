const ConfideMessage = require("../models/ConfideMessage");
const User = require("../models/User");
const { getIo, getOnlineUsers } = require("../socket");

// -------------------- Connexion à un pair --------------------
exports.connectToPair = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { emotion, preferredGender } = req.body;
    const userId = req.user.id;

    if (!emotion || !preferredGender) {
      return res.status(400).json({ success: false, message: "Émotion ou genre préféré manquant." });
    }

    const user = await User.findById(userId);
    if (user.pendingRequest) {
      return res.status(400).json({ success: false, message: "Vous avez déjà une demande en attente." });
    }

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};

    // Cherche un pair disponible qui n'a pas déjà une demande
    const pair = await User.findOne({
      _id: { $ne: userId },
      pendingRequest: null,
      isOnline: true,
      ...genderFilter,
    });

    if (!pair) {
      return res.status(200).json({ success: false, message: "Aucun pair disponible pour le moment." });
    }

    pair.pendingRequest = userId;
    pair.pendingRequestAccepted = false;
    pair.pendingRequestRefused = false;
    await pair.save();

    // Notification uniquement au pair
    const pairSocket = onlineUsers.get(pair._id.toString());
    if (pairSocket) {
      io.to(pairSocket).emit("newPairRequest", {
        senderId: userId,
        senderName: req.user.username,
        senderAvatar: req.user.avatar,
        emotion,
      });
    }

    res.status(200).json({
      success: true,
      message: "Demande envoyée au pair.",
      pair: {
        id: pair._id,
        name: pair.username,
        avatar: pair.avatar || `https://i.pravatar.cc/40?u=${pair._id}`,
      },
    });
  } catch (error) {
    console.error("Erreur connectToPair:", error);
    res.status(500).json({ success: false, message: "Erreur lors de la recherche du pair." });
  }
};

// -------------------- Répondre à la demande --------------------
exports.respondToRequest = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { senderId, accept } = req.body;
    const currentUser = await User.findById(req.user.id);

    if (!currentUser.pendingRequest || currentUser.pendingRequest.toString() !== senderId) {
      return res.status(400).json({ success: false, message: "Aucune demande correspondante." });
    }

    const sender = await User.findById(senderId);
    if (!sender) {
      currentUser.pendingRequest = null;
      await currentUser.save();
      return res.status(404).json({ success: false, message: "L’expéditeur n’existe plus." });
    }

    currentUser.pendingRequestAccepted = accept;
    currentUser.pendingRequestRefused = !accept;
    currentUser.pendingRequest = null;
    await currentUser.save();

    // Notification au sender uniquement
    const senderSocket = onlineUsers.get(senderId.toString());
    if (senderSocket) io.to(senderSocket).emit("pairRequestResponded", { accepted: !!accept });

    if (!accept) return res.json({ success: true, message: "Demande refusée." });

    // Création d'un roomId unique
    const roomId = `${senderId}_${currentUser._id}_${Date.now()}`;

    // Notification pair confirmé pour les deux
    if (senderSocket) {
      io.to(senderSocket).emit("pairConfirmed", {
        pair: { id: currentUser._id, name: currentUser.username, avatar: currentUser.avatar },
        roomId,
      });
    }

    const currentSocket = onlineUsers.get(currentUser._id.toString());
    if (currentSocket) {
      io.to(currentSocket).emit("pairConfirmed", {
        pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
        roomId,
      });
    }

    res.json({
      success: true,
      message: "Demande acceptée.",
      pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
      roomId,
    });
  } catch (error) {
    console.error("Erreur respondToRequest:", error);
    res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};
