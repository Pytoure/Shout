const ConfideMessage = require("../models/ConfideMessage");
const User = require("../models/User");
const admin = require("../config/firebase");
const { getIo, getOnlineUsers } = require("../socket"); // on importe seulement les fonctions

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

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};

    const pair = await User.findOne({
      _id: { $ne: userId },
      pendingRequest: null,
      isOnline: true,
      ...genderFilter,
    });

    if (!pair) {
      return res.status(200).json({
        success: false,
        message: "Aucun pair disponible pour le moment. Réessayez plus tard.",
      });
    }

    pair.pendingRequest = userId;
    await pair.save();

    // 🔔 Notification FCM (optionnel)
    // if (pair.fcmToken) {
    //   const message = {
    //     token: pair.fcmToken,
    //     notification: {
    //       title: "Nouvelle demande de confidences",
    //       body: `${req.user.username} souhaite se confier à vous.`,
    //     },
    //   };
    //   admin.messaging().send(message).catch((err) => console.error("Erreur FCM:", err));
    // }

    // 🔌 Émission Socket.IO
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
    console.error(error);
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

    if (!accept) {
      currentUser.pendingRequest = null;
      await currentUser.save();

      const senderSocket = onlineUsers.get(senderId);
      if (senderSocket) io.to(senderSocket).emit("pairRequestResponded", { accepted: false });

      return res.json({ success: true, message: "Demande refusée." });
    }

    currentUser.pendingRequest = null;
    await currentUser.save();

    const pair = await User.findById(senderId);
    const senderSocket = onlineUsers.get(senderId);
    if (senderSocket) io.to(senderSocket).emit("pairRequestResponded", { accepted: true });

    res.json({
      success: true,
      message: "Demande acceptée.",
      pair: { id: pair._id, name: pair.username, avatar: pair.avatar },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};

// -------------------- Envoyer un message --------------------
exports.sendMessage = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();

    const { receiverId, text } = req.body;
    const senderId = req.user.id;

    if (!receiverId || !text) {
      return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });
    }

    const message = new ConfideMessage({ senderId, receiverId, text });
    await message.save();

    const receiverSocket = onlineUsers.get(receiverId.toString());
    if (receiverSocket) {
      io.to(receiverSocket).emit("receiveMessage", {
        senderId,
        text,
        createdAt: message.createdAt,
      });
    }

    res.status(201).json({ success: true, message });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Erreur lors de l'envoi du message." });
  }
};

// -------------------- Récupérer les messages --------------------
exports.getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const pairId = req.params.pairId;

    if (!pairId) return res.status(400).json({ message: "ID du pair manquant" });

    const messages = await ConfideMessage.find({
      $or: [
        { senderId: userId, receiverId: pairId },
        { senderId: pairId, receiverId: userId },
      ],
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    console.error("Erreur lors de la récupération des messages :", error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération des messages" });
  }
};

// -------------------- Récupérer les demandes en attente --------------------
exports.getPendingRequests = async (req, res) => {
  try {
    const pendingUsers = await User.find({ pendingRequest: req.user.id }).select("username avatar");
    res.json(pendingUsers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération des demandes en attente." });
  }
};

// -------------------- Vérifier l'état d'une demande en attente --------------------
exports.checkPendingStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user.pendingRequest) {
      return res.json({ pending: false });
    }

    const senderId = user.pendingRequest.toString();
    const sender = await User.findById(senderId).select("username avatar");

    res.json({
      pending: true,
      accepted: false, // la réponse sera envoyée via socket si acceptée
      pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur serveur lors de la vérification de la demande." });
  }
};

// -------------------- Demande d’anonymat --------------------
exports.requestAnonymity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    user.isAnonymous = true;
    await user.save();
    res.json({ success: true, message: "Anonymat activé." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur lors de la demande d’anonymat." });
  }
};

// -------------------- Lever l’anonymat --------------------
exports.revealAnonymity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    user.isAnonymous = false;
    await user.save();
    res.json({ success: true, message: "Anonymat levé." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Erreur lors de la levée de l’anonymat." });
  }
};
