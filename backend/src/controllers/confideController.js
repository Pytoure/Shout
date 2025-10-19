const mongoose = require("mongoose");
const ConfideMessage = require("../models/ConfideMessage");
const User = require("../models/User");
const { getIo, getOnlineUsers } = require("../socket");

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

// -------------------- CONNECT TO PAIR -------------------- ._id
// -------------------- CONNECT TO PAIR (debug version) --------------------
exports.connectToPair = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { emotion, preferredGender } = req.body;
    const userId = req.user._id;

    console.log("\n🔎 [connectToPair] Nouvelle tentative de connexion...");
    console.log("👤 userId:", userId);
    console.log("🧠 emotion:", emotion, "preferredGender:", preferredGender);

    if (!emotion || !preferredGender) {
      return res.status(400).json({ success: false, message: "Émotion ou genre manquant." });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: "Utilisateur introuvable." });

    if (user.pendingRequest) {
      return res.status(400).json({ success: false, message: "Demande déjà en attente." });
    }

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};

    const pair = await User.findOne({
      _id: { $ne: userId },
      pendingRequest: null,
      isOnline: true,
      ...genderFilter,
    });

    if (!pair) return res.status(200).json({ success: false, message: "Aucun pair disponible." });

    console.log("✅ Pair trouvé:", pair.username, pair._id);

    // Mettre à jour pendingRequest
    pair.pendingRequest = userId;
    pair.pendingRequestAccepted = false;
    pair.pendingRequestRefused = false;
    await pair.save();

    // Notifier le pair via socket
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
    return res.status(500).json({ success: false, message: "Erreur lors de la recherche du pair." });
  }
};


// -------------------- RESPOND TO PAIR REQUEST --------------------
exports.respondToRequest = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { senderId, accept } = req.body;
    const currentUser = await User.findById(req.user._id);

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

    const senderSockets = onlineUsers.get(senderId.toString());
    if (senderSockets) {
      for (const sid of senderSockets) io.to(sid).emit("pairRequestResponded", { accepted: !!accept });
    }

    if (!accept) return res.json({ success: true, message: "Demande refusée." });

    // Création du roomId
    const roomId = `${senderId}_${currentUser._id}_${Date.now()}`;

    // Notifier le pair et le user avec un objet pair complet
    const currentSockets = onlineUsers.get(currentUser._id.toString());

    if (senderSockets) {
      for (const sid of senderSockets) {
        io.to(sid).emit("pairConfirmed", {
          pair: {
            user1Id: sender._id,
            user2Id: currentUser._id,
            username: sender.username,
            avatar: sender.avatar,
            roomId,
          },
        });
      }
    }

    if (currentSockets) {
      for (const sid of currentSockets) {
        io.to(sid).emit("pairConfirmed", {
          pair: {
            user1Id: currentUser._id,
            user2Id: sender._id,
            username: currentUser.username,
            avatar: currentUser.avatar,
            roomId,
          },
        });
      }
    }

    return res.json({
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
    console.error("respondToRequest:", error);
    return res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};

// -------------------- GET PENDING REQUESTS --------------------
exports.getPendingRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: "Utilisateur introuvable." });

    const pendingRequests = await User.find({ pendingRequest: user._id });
    res.json({ success: true, pendingRequests });
  } catch (err) {
    console.error("getPendingRequests:", err);
    res.status(500).json({ success: false, message: "Erreur lors de la récupération des demandes." });
  }
};

// -------------------- CHECK PENDING STATUS --------------------
exports.checkPendingStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: "Utilisateur introuvable." });

    res.json({
      success: true,
      pendingRequest: user.pendingRequest,
      pendingRequestAccepted: user.pendingRequestAccepted,
      pendingRequestRefused: user.pendingRequestRefused,
    });
  } catch (err) {
    console.error("checkPendingStatus:", err);
    res.status(500).json({ success: false, message: "Erreur lors de la vérification de l'état." });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { receiverId, text, anonymityRequested, roomId } = req.body;
    const senderId = req.user._id;

    if (!receiverId || !text?.trim()) {
      return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });
    }

    const message = new ConfideMessage({
      senderId,
      receiverId,
      text,
      anonymityRequested: !!anonymityRequested,
      roomId: roomId || null,
    });

    try {
      await message.save(); // catch spécifique pour erreurs Mongoose
    } catch (saveErr) {
      console.error("Erreur lors de l'enregistrement du message:", saveErr);
      return res.status(500).json({ success: false, message: "Impossible d'enregistrer le message." });
    }

    const normalizedMsg = normalizeMessage(message, senderId);
    const io = getIo();
    const onlineUsers = getOnlineUsers();

    // Émission sur les sockets si elles existent
    const senderSockets = onlineUsers.get(senderId.toString()) || [];
    const receiverSockets = onlineUsers.get(receiverId.toString()) || [];

    [...senderSockets, ...receiverSockets].forEach((sid) => {
      io.to(sid).emit("newMessage", normalizedMsg);
    });

    return res.status(201).json({ success: true, message: normalizedMsg });
  } catch (error) {
    console.error("🔥 sendMessage error:", error);
    return res.status(500).json({ success: false, message: "Erreur lors de l'envoi du message." });
  }
};


// -------------------- ANONYMITY REQUEST --------------------
exports.requestAnonymity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { pairId } = req.body;
    console.log("👤 requestAnonymity called", { userId, pairId });

    const user = await User.findById(userId);
    if (!user) {
      console.log("❌ requestAnonymity: user not found");
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }

    user.isAnonymous = true;
    await user.save();
    console.log("✅ user set to anonymous");

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const pairSockets = onlineUsers.get(pairId);
    console.log("pairSockets:", pairSockets);

    if (pairSockets) {
      for (const sid of pairSockets) {
        io.to(sid).emit("anonymityRequested", { senderId: userId, senderName: user.username });
      }
      console.log("✅ anonymityRequested emitted");
    }

    return res.json({ success: true, message: "Anonymat activé." });
  } catch (error) {
    console.error("🔥 requestAnonymity error:", error);
    return res.status(500).json({ message: "Erreur lors de la demande d’anonymat." });
  }
};

// -------------------- REVEAL ANONYMITY --------------------
exports.revealAnonymity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { pairId } = req.body;
    console.log("🟢 revealAnonymity called", { userId, pairId });

    const user = await User.findById(userId);
    if (!user) {
      console.log("❌ revealAnonymity: user not found");
      return res.status(404).json({ message: "Utilisateur introuvable." });
    }

    user.isAnonymous = false;
    await user.save();
    console.log("✅ user anonymity removed");

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const pairSockets = onlineUsers.get(pairId);
    console.log("pairSockets:", pairSockets);

    if (pairSockets) {
      for (const sid of pairSockets) {
        io.to(sid).emit("anonymityRevealed", {
          senderId: userId,
          senderName: user.username,
          senderAvatar: user.avatar || null,
        });
      }
      console.log("✅ anonymityRevealed emitted");
    }

    return res.json({ success: true, message: "Anonymat levé.", senderName: user.username, senderAvatar: user.avatar || null });
  } catch (error) {
    console.error("🔥 revealAnonymity error:", error);
    return res.status(500).json({ message: "Erreur lors de la levée de l’anonymat." });
  }
};

// -------------------- GET MESSAGES --------------------
exports.getMessages = async (req, res) => {
  try {
    const userId = req.user._id;
    const { pairId } = req.params;

    console.log("📥 getMessages called");
    console.log("userId:", userId, "pairId:", pairId);

    if (!pairId) {
      console.log("❌ getMessages aborted: pairId missing");
      return res.status(400).json({ message: "Paramètre pairId manquant." });
    }

    const messages = await ConfideMessage.find({
      $or: [
        { senderId: userId, receiverId: pairId },
        { senderId: pairId, receiverId: userId },
      ],
    })
      .sort({ createdAt: 1 })
      .populate("senderId", "username");

    console.log(`✅ ${messages.length} messages retrieved from DB`);

    const normalized = messages.map((m) => normalizeMessage(m, userId));
    console.log("normalized messages:", normalized);

    res.json(normalized);
  } catch (err) {
    console.error("🔥 getMessages error:", err);
    res.status(500).json({ message: "Erreur lors de la récupération des messages." });
  }
};
