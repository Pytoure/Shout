// src/routes/shoutRoutes.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const { protect } = require("../middleware/authMiddleware");
const { createShout, getShouts, getUserShouts, reactToShout } = require("../controllers/shoutController");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");

// -------------------- CONFIGURATION MULTER --------------------
// Stockage en mémoire pour upload direct sur Cloudinary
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
    if (allowedTypes.includes(file.mimetype) || file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non supporté: ${file.mimetype}`), false);
    }
  },
});

// -------------------- ROUTES SHOUTS --------------------

// 🔹 Créer un shout (texte + audio/image/vidéo possible)
router.post(
  "/",
  protect,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        console.error("❌ Erreur Multer:", err);
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ message: `Le fichier dépasse ${MAX_FILE_SIZE_MB} Mo` });
        }
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const { content, emotion, category } = req.body;
      const userId = req.user._id;

      let fileUrl = null;

      if (req.file) {
        await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { resource_type: req.file.mimetype.startsWith("audio/") || req.file.mimetype.startsWith("video/") ? "video" : "image" },
            (error, result) => {
              if (error) reject(error);
              else {
                fileUrl = result.secure_url;
                resolve();
              }
            }
          );
          streamifier.createReadStream(req.file.buffer).pipe(stream);
        });
      }

      const newShout = await createShout({
        content: content || "",
        audio: req.file && req.file.mimetype.startsWith("audio/") ? fileUrl : null,
        media: req.file && !req.file.mimetype.startsWith("audio/") ? fileUrl : null,
        emotion: emotion || "autre",
        category: category || "general",
        user: userId,
      });

      res.status(201).json(newShout);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la création du shout", error: err.message });
    }
  }
);

// 🔹 Récupérer tous les shouts
router.get("/", getShouts);

// 🔹 Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// 🔹 Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
