const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const {
  createPost,
  getPosts,
  getUserPosts,
} = require("../controllers/postController");

// Créer un post (upload média)
router.post("/", protect, upload.single("file"), createPost);

// Récupérer tous les posts (avec infos utilisateur)
router.get("/", getPosts);

// Récupérer posts d’un utilisateur (avec infos utilisateur)
router.get("/user/:userId", getUserPosts);

module.exports = router;
