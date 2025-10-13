const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const {
  createPost,
  getPosts,
  getUserPosts,
  reactToPost,
  toggleFollow,
} = require("../controllers/postController");

// --- POSTS ---
// Créer un ou plusieurs posts (upload médias)
router.post("/", protect, upload.array("file", 10), createPost); // max 10 fichiers

// Récupérer tous les posts
router.get("/", getPosts);

// Récupérer les posts d’un utilisateur
router.get("/user/:userId", getUserPosts);

// --- RÉACTIONS ---
router.post("/react", protect, reactToPost);

// --- FOLLOW / UNFOLLOW ---
router.post("/follow/:userId", protect, toggleFollow);

module.exports = router;
