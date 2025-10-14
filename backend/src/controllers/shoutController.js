const Shout = require("../models/Shout");
const { getIo } = require("../socket");
const path = require("path");
const fs = require("fs");

const MAX_AUDIO_SIZE_MB = 50;

// -------------------- CRÉATION D’UN SHOUT --------------------
const createShout = async (req, res) => {
  try {
    const { content = "", emotion, category } = req.body;

    console.log("📩 REQ BODY:", req.body);
    console.log("🎧 REQ FILE:", req.file);

    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    const hasText = content && content.replace(/<p><br><\/p>/g, "").trim() !== "";
    const hasAudio = req.file;

    if (!hasText && !hasAudio) {
      return res.status(400).json({ message: "Le contenu texte ou audio est requis" });
    }

    let audioPath = null;
    if (hasAudio) {
      // Vérification taille fichier
      const fileSizeMB = req.file.size / 1024 / 1024;
      if (fileSizeMB > MAX_AUDIO_SIZE_MB) {
        return res.status(413).json({
          message: `Le fichier audio dépasse la taille maximale autorisée (${MAX_AUDIO_SIZE_MB} Mo)`,
        });
      }
      audioPath = `/uploads/audio/${req.file.filename}`;
      console.log("✅ Audio sauvegardé :", audioPath);
    }

    const newShout = await Shout.create({
      content: hasText ? content.replace(/<p><br><\/p>/g, "").trim() : "",
      emotion: emotion || "amour",
      category: category || "confession",
      audio: audioPath,
      user: req.user.id,
    });

    const populatedShout = await Shout.findById(newShout._id).populate(
      "user",
      "username avatar"
    );

    const io = getIo();
    io.emit("newShout", populatedShout);

    return res.status(201).json(populatedShout);
  } catch (error) {
    console.error("❌ Erreur lors de la création du shout:", error);

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        message: `Le fichier audio dépasse la taille maximale autorisée (${MAX_AUDIO_SIZE_MB} Mo)`,
      });
    }

    return res.status(500).json({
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

    if (!reactionType) return res.status(400).json({ message: "Type de réaction manquant" });
    if (!req.user || !req.user.id) return res.status(401).json({ message: "Utilisateur non authentifié" });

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

    const updatedShout = await Shout.findById(shoutId).populate("user", "username avatar");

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
