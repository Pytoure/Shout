const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const {
  createPost,
  getPosts,
  getUserPosts,
  reactToPost, // ajout pour réactions
} = require("../controllers/postController");

// --- POSTS ---
// Créer un post (upload média)
router.post("/", protect, upload.single("file"), createPost);

// Récupérer tous les posts (avec infos utilisateur)
router.get("/", getPosts);

// Récupérer les posts d’un utilisateur (avec infos utilisateur)
router.get("/user/:userId", getUserPosts);

// --- RÉACTIONS ---
// Ajouter ou modifier une réaction sur un post
router.post("/react", protect, reactToPost);

module.exports = router;
