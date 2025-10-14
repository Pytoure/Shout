const Shout = require("../models/Shout");
const { getIo } = require("../socket");
const cloudinary = require("cloudinary").v2;

const MAX_FILE_SIZE_MB = 200;

// -------------------- CONFIG CLOUDINARY --------------------
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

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
    const hasFile = req.file;

    if (!hasText && !hasFile) {
      return res.status(400).json({
        message: "Le contenu texte, image, vidéo ou audio est requis",
      });
    }

    let mediaUrl = null;

    // --- Upload sur Cloudinary si un fichier existe ---
    if (hasFile) {
      const fileSizeMB = req.file.size / 1024 / 1024;
      if (fileSizeMB > MAX_FILE_SIZE_MB) {
        return res.status(413).json({
          message: `Le fichier dépasse la taille maximale autorisée (${MAX_FILE_SIZE_MB} Mo)`,
        });
      }

      console.log("🚀 Début upload vers Cloudinary...");

      mediaUrl = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: "auto", folder: "shouts_media" },
          (error, result) => {
            if (error) {
              console.error("❌ Erreur Cloudinary:", error);
              reject(new Error("Échec de l'upload Cloudinary"));
            } else {
              console.log("✅ Upload Cloudinary réussi :", result.secure_url);
              resolve(result.secure_url);
            }
          }
        );

        if (req.file && req.file.buffer) {
          stream.end(req.file.buffer);
        } else {
          reject(new Error("Fichier audio manquant dans la requête"));
        }
      });
    }

    // --- Création du shout ---
    const newShout = await Shout.create({
      content: hasText ? content.replace(/<p><br><\/p>/g, "").trim() : "",
      emotion: emotion || "amour",
      category: category || "confession",
      audio: mediaUrl, // peut être null si texte seul
      user: req.user.id,
    });

    const populatedShout = await Shout.findById(newShout._id).populate("user", "username avatar");

    const io = getIo();
    io.emit("newShout", populatedShout);

    return res.status(201).json(populatedShout);
  } catch (error) {
    console.error("❌ Erreur lors de la création du shout:", error.message);
    return res.status(500).json({
      message: "Erreur serveur lors de la création du shout",
      error: error.message,
    });
  }
};
