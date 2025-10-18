const express = require("express");
const router = express.Router();
const multer = require("multer");
const streamifier = require("streamifier");
const cloudinary = require("../config/cloudinary");
const { protect } = require("../middleware/authMiddleware");
const { createShout, getShouts, getUserShouts, reactToShout } = require("../controllers/shoutController");
const { getIo } = require("../socket"); // 🔹 Pour Socket.IO

// -------------------- MULTER --------------------
const storage = multer.memoryStorage();
const MAX_FILE_SIZE_MB = 50;

const allowedTypes = [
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
    if (allowedTypes.includes(file.mimetype) || file.mimetype.startsWith("audio/")) {
      cb(null, true);
    } else {
      cb(new Error(`Type de fichier non supporté: ${file.mimetype}`), false);
    }
  },
});

// -------------------- ROUTES --------------------

// 🔹 Créer un shout (texte + audio)
router.post("/", protect, upload.single("audio"), async (req, res) => {
  try {
    console.log("✅ req.body:", req.body);
    console.log("✅ req.file:", req.file);

    const { content, emotion, category } = req.body;
    const userId = req.user.id;
    let audioUrl = null;

    if (req.file) {
      audioUrl = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          { resource_type: "video", folder: "shouts_audio" },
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

    const newShout = await createShout({
      content: content || "",
      emotion: emotion || "autre",
      category: category || "general",
      audio: audioUrl,
      user: userId,
    });

    // 🔹 Émission du shout à tous les utilisateurs connectés
    try {
      const io = getIo();
      io.emit("newShout", {
        ...newShout.toObject(),
        user: {
          id: req.user.id,
          username: req.user.username,
          avatar: req.user.avatar || null,
        },
      });
      console.log("📡 Nouveau shout émis via Socket.IO");
    } catch (err) {
      console.error("❌ Erreur Socket.IO:", err);
    }

    res.status(201).json(newShout);
  } catch (error) {
    console.error("❌ Erreur lors de la création du shout:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
});

// 🔹 Récupérer tous les shouts
router.get("/", getShouts);

// 🔹 Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// 🔹 Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
