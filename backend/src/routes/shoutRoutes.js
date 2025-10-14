const express = require("express");
const router = express.Router();
const multer = require("multer");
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

// Créer un shout
router.post("/", protect, upload.single("file"), createShout);

// Récupérer tous les shouts
router.get("/", getShouts);

// Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
