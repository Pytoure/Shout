const Shout = require("../models/Shout");
const { getIo } = require("../socket");

// -------------------- CRÉATION D’UN SHOUT --------------------
const createShout = async (req, res) => {
  try {
    const { content, emotion, category } = req.body;

    console.log("REQ FILE:", req.file); // 🔍 Debug : vérifier si Multer a bien récupéré le fichier

    // Vérifie qu'il y a au moins du texte ou un fichier audio
    if ((!content || content.trim() === "") && !req.file) {
      return res.status(400).json({ message: "Le contenu texte ou audio est requis" });
    }

    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    let audioPath = null;
    if (req.file) {
      // Chemin accessible depuis le frontend
      audioPath = `/uploads/audio/${req.file.filename}`;
    }

    const newShout = await Shout.create({
      content: content?.trim() || "",
      emotion: emotion || null,
      category: category || null,
      audio: audioPath,
      user: req.user.id,
    });

    const populatedShout = await Shout.findById(newShout._id).populate(
      "user",
      "username avatar"
    );

    // Émission Socket.IO pour mise à jour temps réel
    const io = getIo();
    io.emit("newShout", populatedShout);

    res.status(201).json(populatedShout);
  } catch (error) {
    console.error("Erreur lors de la création du shout:", error);

    // Gestion Multer pour fichiers trop volumineux
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        message: "Le fichier audio dépasse la taille maximale autorisée (50 Mo)",
      });
    }

    res.status(500).json({
      message: "Erreur serveur lors de la création du shout",
      error: error.message,
    });
  }
};

// -------------------- RÉCUPÉRER TOUS LES SHOUTS --------------------
const getShouts = async (req, res) => {
  try {
    const shouts = await Shout.find()
      .populate("user", "username avatar")
      .sort({ createdAt: -1 });
    res.json(shouts);
  } catch (error) {
    console.error("Erreur lors de la récupération des shouts:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération des shouts",
      error: error.message,
    });
  }
};

// -------------------- RÉCUPÉRER LES SHOUTS D’UN UTILISATEUR --------------------
const getUserShouts = async (req, res) => {
  try {
    const userId = req.params.id;
    if (!userId) return res.status(400).json({ message: "ID utilisateur manquant" });

    const shouts = await Shout.find({ user: userId })
      .populate("user", "username avatar")
      .sort({ createdAt: -1 });

    res.json(shouts);
  } catch (error) {
    console.error("Erreur lors de la récupération des shouts utilisateur:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la récupération des shouts utilisateur",
      error: error.message,
    });
  }
};

// -------------------- AJOUT OU MODIFICATION D’UNE RÉACTION --------------------
const reactToShout = async (req, res) => {
  try {
    const shoutId = req.params.id;
    const { reactionType } = req.body;

    if (!reactionType)
      return res.status(400).json({ message: "Type de réaction manquant" });
    if (!req.user || !req.user.id)
      return res.status(401).json({ message: "Utilisateur non authentifié" });

    const shout = await Shout.findById(shoutId);
    if (!shout) return res.status(404).json({ message: "Shout non trouvé" });

    if (!shout.reactions) shout.reactions = {};

    // Supprime la réaction précédente de cet utilisateur
    Object.keys(shout.reactions).forEach((key) => {
      shout.reactions[key] = shout.reactions[key].filter(
        (id) => id.toString() !== req.user.id.toString()
      );
    });

    if (!shout.reactions[reactionType]) shout.reactions[reactionType] = [];
    shout.reactions[reactionType].push(req.user.id.toString());

    await shout.save();

    const updatedShout = await Shout.findById(shoutId).populate(
      "user",
      "username avatar"
    );

    // Émission Socket.IO pour mise à jour temps réel
    const io = getIo();
    io.emit("updateReaction", { shoutId, reactions: updatedShout.reactions });

    res.json(updatedShout);
  } catch (error) {
    console.error("Erreur lors de la réaction au shout:", error);
    res.status(500).json({
      message: "Erreur serveur lors de la réaction au shout",
      error: error.message,
    });
  }
};

module.exports = {
  createShout,
  getShouts,
  getUserShouts,
  reactToShout,
};
