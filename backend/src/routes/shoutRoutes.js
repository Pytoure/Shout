const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const {
  createShout,
  getShouts,
  getUserShouts,
  reactToShout,
} = require("../controllers/shoutController");

// -------------------- CONFIGURATION MULTER --------------------
const audioStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "../uploads/audio");
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const audioFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("audio/")) cb(null, true);
  else cb(new Error("Seuls les fichiers audio sont autorisés"), false);
};

const upload = multer({
  storage: audioStorage,
  fileFilter: audioFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 5 Mo max par audio
});

// -------------------- ROUTES SHOUTS --------------------

// Créer un shout (texte + audio possible)
router.post("/", protect, upload.single("audio"), createShout);

// Récupérer tous les shouts
router.get("/", getShouts);

// Récupérer les shouts d’un utilisateur
router.get("/user/:id", getUserShouts);

// Réagir à un shout
router.post("/react/:id", protect, reactToShout);

module.exports = router;
