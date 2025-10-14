const express = require("express");
const router = express.Router();
const multer = require("multer");
const streamifier = require("streamifier");
const cloudinary = require("../config/cloudinary");
const { protect } = require("../middleware/authMiddleware");
const {
  createShout,
  getShouts,
  getUserShouts,
  reactToShout,
} = require("../controllers/shoutController");

// -------------------- MULTER --------------------
const storage = multer.memoryStorage();
const MAX_FILE_SIZE_MB = 200;

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/mov",
  "video/avi",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "audio/x-wav",
  "audio/flac",
  "audio/x-m4a",
  "audio/m4a",
];

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (
      allowedTypes.includes(file.mimetype) ||
      file.mimetype.startsWith("audio/") ||
      file.mimetype.startsWith("video/")
    ) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non supporté: ${file.mimetype}`), false);
    }
  },
});

// -------------------- ROUTES --------------------

// 🔹 Créer un shout (texte + média)
router.post("/", protect, (req, res, next) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      console.error("❌ Erreur Multer:", err);
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: `Le fichier dépasse ${MAX_FILE_SIZE_MB} Mo` });
      }
      return res.status(400).json({ message: err.message });
    }

    try {
      const { content, emotion, category } = req.body;
      const userId = req.user.id;

      let mediaUrl = null;

      // Si fichier uploadé, envoie vers Cloudinary
      if (req.file) {
        const resourceType = req.file.mimetype.startsWith("audio/") || req.file.mimetype.startsWith("video/") ? "video" : "image";

        mediaUrl = await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            { resource_type: resourceType, folder: "shouts_media" },
            (error, result) => {
              if (error) {
                console.error("❌ Cloudinary error:", error);
                reject(new Error("Échec de l'upload Cloudinary"));
              } else {
                resolve(result.secure_url);
              }
            }
          );
          streamifier.createReadStream(req.file.buffer).pipe(uploadStream);
        });
      }

      // Appel du controller createShout en passant le lien media
      const newShout = await createShout({
        content: content || "",
        emotion: emotion || "autre",
        category: category || "general",
        audio: req.file && req.file.mimetype.startsWith("audio/") ? mediaUrl : null,
        media: req.file && !req.file.mimetype.startsWith("audio/") ? mediaUrl : null,
        user: userId,
      });

      res.status(201).json(newShout);
    } catch (error) {
      console.error("❌ Erreur lors de la création du shout:", error);
      res.status(500).json({ message: "Erreur serveur lors de la création du shout", error: error.message });
    }
  });
});

// 🔹 Récupérer tous les shouts
router.get("/", getShouts);

// 🔹 Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// 🔹 Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
