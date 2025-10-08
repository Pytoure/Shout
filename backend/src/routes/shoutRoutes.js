// backend/routes/shoutRoutes.js
const express = require("express");
const { 
  createShout, 
  getShouts, 
  getUserShouts, 
  reactToShout 
} = require("../controllers/shoutController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Publier un shout (nécessite connexion)
router.post("/", protect, createShout);

// Voir tous les shouts
router.get("/", getShouts);

// Voir les shouts d’un utilisateur spécifique
router.get("/user/:id", protect, getUserShouts);

// Réagir à un shout (toggle réaction)
router.post("/:id/reaction", protect, reactToShout);

module.exports = router;
