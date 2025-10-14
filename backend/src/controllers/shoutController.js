// -------------------- IMPORTS --------------------
const Shout = require("../models/Shout");
const { getIo } = require("../socket");
const cloudinary = require("cloudinary").v2;

// -------------------- CONFIG CLOUDINARY --------------------
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

// -------------------- CRÉATION D’UN SHOUT --------------------
const createShout = async (req, res) => {
  try {
    const { content = "", emotion = "amour", category = "confession" } = req.body;

    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    const hasText = content.replace(/<p><br><\/p>/g, "").trim() !== "";
    const hasFile = req.file;

    if (!hasText && !hasFile) {
      return res.status(400).json({
        message: "Le contenu texte, audio, image ou vidéo est requis",
      });
    }

    let mediaUrl = null;
    let audioUrl = null;

    if (hasFile) {
      mediaUrl = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type:
              req.file.mimetype.startsWith("audio/") ||
              req.file.mimetype.startsWith("video/")
                ? "video"
                : "image",
            folder: "shouts_media",
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result.secure_url);
          }
        );
        require("streamifier")
          .createReadStream(req.file.buffer)
          .pipe(stream);
      });

      if (req.file.mimetype.startsWith("audio/")) audioUrl = mediaUrl;
    }

    const newShout = await Shout.create({
      content: hasText ? content.replace(/<p><br><\/p>/g, "").trim() : "",
      emotion,
      category,
      audio: audioUrl,
      media: !req.file?.mimetype.startsWith("audio/") ? mediaUrl : null,
      user: req.user.id,
    });

    const populatedShout = await Shout.findById(newShout._id).populate(
      "user",
      "username avatar"
    );

    getIo().emit("newShout", populatedShout);

    return res.status(201).json(populatedShout);
  } catch (error) {
    console.error("❌ Erreur lors de la création du shout:", error);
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
    console.error("❌ Erreur récupération shouts:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// -------------------- RÉCUPÉRER LES SHOUTS D’UN UTILISATEUR --------------------
const getUserShouts = async (req, res) => {
  try {
    const userId = req.params.id;
    if (!userId)
      return res.status(400).json({ message: "ID utilisateur manquant" });

    const shouts = await Shout.find({ user: userId })
      .populate("user", "username avatar")
      .sort({ createdAt: -1 });

    res.json(shouts);
  } catch (error) {
    console.error("❌ Erreur récupération shouts utilisateur:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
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

    // Ajoute la nouvelle réaction
    if (!shout.reactions[reactionType]) shout.reactions[reactionType] = [];
    shout.reactions[reactionType].push(req.user.id.toString());

    await shout.save();

    const updatedShout = await Shout.findById(shoutId).populate(
      "user",
      "username avatar"
    );

    getIo().emit("updateReaction", {
      shoutId,
      reactions: updatedShout.reactions,
    });

    res.json(updatedShout);
  } catch (error) {
    console.error("❌ Erreur réaction shout:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// -------------------- EXPORT --------------------
module.exports = {
  createShout,
  getShouts,
  getUserShouts,
  reactToShout,
};
