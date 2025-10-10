const express = require("express");
const { createPost, getPosts, getUserPosts } = require("../controllers/postController");
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

const router = express.Router();

// Créer un nouveau post (avec média)
router.post("/posts", protect, upload.single("file"), createPost);

// Récupérer tous les posts (pour le feed)
router.get("/posts", protect, getPosts);

// Récupérer les posts d’un utilisateur spécifique
router.get("/posts/user/:userId", protect, getUserPosts);

module.exports = router;
