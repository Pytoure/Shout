const express = require("express");
const { getProfile, updateProfile } = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware"); // middleware token
const upload = require("../middleware/upload"); // middleware multer
const router = express.Router();

// Récupérer le profil
router.get("/profile", protect, getProfile);

// Mettre à jour le profil + avatar
router.put("/profile", protect, upload.single("avatar"), updateProfile);

module.exports = router;
