const express = require("express");
const { getProfile, updateProfile, toggleFollow } = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const router = express.Router();

// --- PROFIL ---
// Récupérer le profil
router.get("/profile", protect, getProfile);

// Mettre à jour le profil + avatar
router.put("/profile", protect, upload.single("avatar"), updateProfile);

// --- FOLLOW / UNFOLLOW ---
// Suivre ou se désabonner d’un utilisateur
router.post("/follow/:userId", protect, toggleFollow);

module.exports = router;
