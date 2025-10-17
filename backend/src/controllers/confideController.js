const mongoose = require("mongoose");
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
    if (!user) return res.status(404).json({ success: false, message: "Utilisateur introuvable." });
    if (user.pendingRequest) {
      return res.status(400).json({ success: false, message: "Vous avez déjà une demande en attente." });
    }

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};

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

    const pairSockets = onlineUsers.get(pair._id.toString());
    if (pairSockets) {
      for (const sid of pairSockets) {
        io.to(sid).emit("newPairRequest", {
          senderId: userId,
          senderName: user.username,
          senderAvatar: user.avatar,
          emotion,
        });
      }
    }

    return res.status(200).json({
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
    return res.status(500).json({ success: false, message: "Erreur lors de la recherche du pair." });
  }
};

// -------------------- Répondre à la demande --------------------
exports.respondToRequest = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { senderId, accept } = req.body;
    const currentUser = await User.findById(req.user.id);

    if (!currentUser || !currentUser.pendingRequest || currentUser.pendingRequest.toString() !== senderId) {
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

    const senderSockets = onlineUsers.get(senderId.toString());
    if (senderSockets) {
      for (const sid of senderSockets) {
        io.to(sid).emit("pairRequestResponded", { accepted: !!accept });
      }
    }

    if (!accept) return res.json({ success: true, message: "Demande refusée." });

    const roomId = `${senderId}_${currentUser._id}_${Date.now()}`;

    if (senderSockets) {
      for (const sid of senderSockets) {
        io.to(sid).emit("pairConfirmed", {
          pair: { id: currentUser._id, name: currentUser.username, avatar: currentUser.avatar },
          roomId,
        });
      }
    }

    const currentSockets = onlineUsers.get(currentUser._id.toString());
    if (currentSockets) {
      for (const sid of currentSockets) {
        io.to(sid).emit("pairConfirmed", {
          pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
          roomId,
        });
      }
    }

    return res.json({
      success: true,
      message: "Demande acceptée.",
      pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
      roomId,
    });
  } catch (error) {
    console.error("Erreur respondToRequest:", error);
    return res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};

// -------------------- Envoyer un message --------------------
exports.sendMessage = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { receiverId, text, anonymityRequested } = req.body;
    const senderId = req.user.id;

    if (!receiverId || !text?.trim()) {
      return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });
    }

    const message = new ConfideMessage({
      senderId,
      receiverId,
      text,
      anonymityRequested: !!anonymityRequested,
    });
    await message.save();

    const receiverSockets = onlineUsers.get(receiverId.toString());
    if (receiverSockets) {
      for (const sid of receiverSockets) {
        io.to(sid).emit("newMessage", {
          _id: message._id,
          senderId,
          receiverId,
          text,
          anonymityRequested: message.anonymityRequested,
          createdAt: message.createdAt,
        });
      }
    }

    return res.status(201).json({ success: true, message });
  } catch (error) {
    console.error("Erreur sendMessage:", error);
    return res.status(500).json({ success: false, message: "Erreur lors de l'envoi du message." });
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
        { senderId: mongoose.Types.ObjectId(userId), receiverId: mongoose.Types.ObjectId(pairId) },
        { senderId: mongoose.Types.ObjectId(pairId), receiverId: mongoose.Types.ObjectId(userId) },
      ],
    }).sort({ createdAt: 1 });

    return res.json(messages);
  } catch (error) {
    console.error("Erreur getMessages:", error);
    return res.status(500).json({ message: "Erreur serveur lors de la récupération des messages" });
  }
};

// -------------------- Demandes en attente --------------------
exports.getPendingRequests = async (req, res) => {
  try {
    const pendingUsers = await User.find({
      pendingRequest: req.user.id,
      pendingRequestAccepted: false,
      pendingRequestRefused: false,
    }).select("username avatar");
    return res.json(pendingUsers);
  } catch (error) {
    console.error("Erreur getPendingRequests:", error);
    return res.status(500).json({ message: "Erreur serveur lors de la récupération des demandes en attente." });
  }
};

// -------------------- Vérifier l'état d'une demande --------------------
exports.checkPendingStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user?.pendingRequest) return res.json({ pending: false });

    const senderId = user.pendingRequest.toString();
    const sender = await User.findById(senderId).select("username avatar");

    if (!sender) {
      user.pendingRequest = null;
      await user.save();
      return res.json({ pending: false });
    }

    return res.json({
      pending: true,
      accepted: false,
      pair: { id: sender._id, name: sender.username, avatar: sender.avatar },
    });
  } catch (error) {
    console.error("Erreur checkPendingStatus:", error);
    return res.status(500).json({ message: "Erreur serveur lors de la vérification de la demande." });
  }
};

// -------------------- Demande d’anonymat --------------------
exports.requestAnonymity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    user.isAnonymous = true;
    await user.save();
    return res.json({ success: true, message: "Anonymat activé." });
  } catch (error) {
    console.error("Erreur requestAnonymity:", error);
    return res.status(500).json({ message: "Erreur lors de la demande d’anonymat." });
  }
};

// -------------------- Lever l’anonymat --------------------
exports.revealAnonymity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

    user.isAnonymous = false;
    await user.save();
    return res.json({ success: true, message: "Anonymat levé." });
  } catch (error) {
    console.error("Erreur revealAnonymity:", error);
    return res.status(500).json({ message: "Erreur lors de la levée de l’anonymat." });
  }
};
