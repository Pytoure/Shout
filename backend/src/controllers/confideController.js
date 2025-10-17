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

// -------------------- CONNECT TO PAIR --------------------
// -------------------- CONNECT TO PAIR (debug version) --------------------
exports.connectToPair = async (req, res) => {
  try {
    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const { emotion, preferredGender } = req.body;
    const userId = req.user.id;

    console.log("\n🔎 [connectToPair] Nouvelle tentative de connexion...");
    console.log("👤 userId:", userId);
    console.log("🧠 emotion:", emotion, "preferredGender:", preferredGender);

    if (!emotion || !preferredGender) {
      console.log("❌ Champ manquant: emotion ou preferredGender");
      return res.status(400).json({ success: false, message: "Émotion ou genre manquant." });
    }

    const user = await User.findById(userId);
    if (!user) {
      console.log("❌ Utilisateur introuvable:", userId);
      return res.status(404).json({ success: false, message: "Utilisateur introuvable." });
    }

    console.log("✅ Utilisateur trouvé:", user.username);
    console.log("🟢 user.pendingRequest:", user.pendingRequest);

    if (user.pendingRequest) {
      console.log("⚠️ Utilisateur a déjà une demande en attente:", user.pendingRequest);
      return res.status(400).json({ success: false, message: "Demande déjà en attente." });
    }

    const genderFilter = preferredGender !== "any" ? { gender: preferredGender } : {};
    console.log("📋 Filtre appliqué:", genderFilter);

    console.log("📡 Recherche d’un pair disponible...");
    const pair = await User.findOne({
      _id: { $ne: userId },
      pendingRequest: null,
      isOnline: true,
      ...genderFilter,
    });

    if (!pair) {
      console.log("🚫 Aucun pair trouvé.");
      console.log("🧾 Vérification de l’état global des utilisateurs en ligne...");
      const online = await User.find({ isOnline: true }, "username gender pendingRequest");
      console.log("🧍‍♂️ Utilisateurs en ligne:", online.length);
      online.forEach(u => {
        console.log(`- ${u.username} (${u.gender}) pendingRequest:`, u.pendingRequest);
      });

      return res.status(200).json({ success: false, message: "Aucun pair disponible." });
    }

    console.log("✅ Pair trouvé:", pair.username, pair._id);

    pair.pendingRequest = userId;
    pair.pendingRequestAccepted = false;
    pair.pendingRequestRefused = false;
    await pair.save();
    console.log("💾 Pair mis à jour avec pendingRequest:", userId);

    const pairSockets = onlineUsers.get(pair._id.toString());
    console.log("🧩 pairSockets:", pairSockets);

    if (pairSockets) {
      for (const sid of pairSockets) {
        io.to(sid).emit("newPairRequest", {
          senderId: userId,
          senderName: user.username,
          senderAvatar: user.avatar,
          emotion,
        });
      }
      console.log("📨 newPairRequest envoyé via Socket.io");
    } else {
      console.log("⚠️ Aucun socket actif pour le pair trouvé.");
    }

    return res.status(200).json({
      success: true,
      message: "Demande envoyée.",
      pair: { id: pair._id, username: pair.username, avatar: pair.avatar },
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

    const senderSockets = onlineUsers.get(senderId.toString());
    if (senderSockets) {
      for (const sid of senderSockets) io.to(sid).emit("pairRequestResponded", { accepted: !!accept });
    }

    if (!accept) return res.json({ success: true, message: "Demande refusée." });

    // Création du roomId pour la conversation
    const roomId = `${senderId}_${currentUser._id}_${Date.now()}`;

    // Notifier le pair et le user
    const currentSockets = onlineUsers.get(currentUser._id.toString());
    if (senderSockets) {
      for (const sid of senderSockets)
        io.to(sid).emit("pairConfirmed", {
          pair: { id: currentUser._id, username: currentUser.username, avatar: currentUser.avatar },
          roomId,
        });
    }
    if (currentSockets) {
      for (const sid of currentSockets)
        io.to(sid).emit("pairConfirmed", {
          pair: { id: sender._id, username: sender.username, avatar: sender.avatar },
          roomId,
        });
    }

    return res.json({
      success: true,
      message: "Demande acceptée.",
      pair: { id: sender._id, username: sender.username, avatar: sender.avatar },
      roomId,
    });
  } catch (error) {
    console.error("respondToRequest:", error);
    return res.status(500).json({ success: false, message: "Erreur lors de la réponse à la demande." });
  }
};

// -------------------- GET PENDING REQUESTS --------------------
exports.getPendingRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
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
    const user = await User.findById(req.user.id);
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
    const senderId = req.user.id;

    console.log("📩 sendMessage called");
    console.log("senderId:", senderId, "receiverId:", receiverId, "text:", text, "anonymityRequested:", anonymityRequested, "roomId:", roomId);

    if (!receiverId || !text?.trim()) {
      console.log("❌ sendMessage aborted: missing receiverId or text");
      return res.status(400).json({ success: false, message: "Texte ou destinataire manquant." });
    }

    const message = new ConfideMessage({ senderId, receiverId, text, anonymityRequested: !!anonymityRequested, roomId: roomId || null });
    await message.save();
    console.log("✅ message saved:", message);

    const normalizedMsg = normalizeMessage(message, senderId);
    console.log("normalizedMsg:", normalizedMsg);

    const io = getIo();
    const onlineUsers = getOnlineUsers();
    const senderSockets = onlineUsers.get(senderId.toString());
    const receiverSockets = onlineUsers.get(receiverId.toString());

    console.log("senderSockets:", senderSockets, "receiverSockets:", receiverSockets);

    [senderSockets, receiverSockets].forEach((sockets) => {
      if (sockets) sockets.forEach((sid) => io.to(sid).emit("newMessage", normalizedMsg));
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
    const userId = req.user.id;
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
    const userId = req.user.id;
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
    const userId = req.user.id;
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
