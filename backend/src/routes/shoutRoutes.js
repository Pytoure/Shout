const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { protect } = require("../middleware/authMiddleware");
const {
  createShout,
  getShouts,
  getUserShouts,
  reactToShout,
} = require("../controllers/shoutController");

// -------------------- CONFIGURATION MULTER --------------------
const audioStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, "../uploads/audio");
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".webm";
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

// -------------------- FILTRE AUDIO --------------------
const audioFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "audio/webm",
    "audio/webm; codecs=opus",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
    "audio/aac",
    "audio/x-wav",
    "audio/flac",
    "audio/x-m4a",
    "audio/m4a",
  ];

  if (allowedMimeTypes.includes(file.mimetype) || file.mimetype.startsWith("audio/")) {
    cb(null, true);
  } else {
    cb(new Error(`Type de fichier non supporté: ${file.mimetype}`), false);
  }
};

const upload = multer({
  storage: audioStorage,
  fileFilter: audioFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 Mo max
});

// -------------------- ROUTES SHOUTS --------------------

// 🔹 Créer un shout (texte + audio possible)
router.post(
  "/",
  protect,
  (req, res, next) => {
    upload.single("audio")(req, res, (err) => {
      if (err) {
        console.error("❌ Erreur Multer:", err);
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ message: "Le fichier audio dépasse 50 Mo" });
        }
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  },
  createShout
);

// 🔹 Récupérer tous les shouts
router.get("/", getShouts);

// 🔹 Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// 🔹 Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
