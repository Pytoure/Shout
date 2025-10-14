// backend/routes/confideRoutes.js
const express = require("express");
const router = express.Router();
const confideController = require("../controllers/confideController");
const { protect } = require("../middleware/authMiddleware");

// -------------------- ROUTES CONFIDE --------------------

// Connexion à un pair disponible selon émotion et genre préféré
router.post("/connect", protect, confideController.connectToPair);

// Répondre à une demande de confidences (accept/refuse)
router.post("/respond", protect, confideController.respondToRequest);

// Récupérer toutes les demandes en attente pour l'utilisateur connecté
router.get("/pending", protect, confideController.getPendingRequests);

// Envoyer un message à un pair
router.post("/send", protect, confideController.sendMessage);

// Récupérer les messages échangés avec un pair spécifique
router.get("/messages/:pairId", protect, confideController.getMessages);

// Demande d’anonymat pour se confier sans révéler son identité
router.post("/anonymity/request", protect, confideController.requestAnonymity);

// Lever l’anonymat après l’échange
router.post("/anonymity/reveal", protect, confideController.revealAnonymity);

// -------------------- NOUVELLE ROUTE --------------------
// Vérifier l'état d'une demande en attente pour fallback frontend
// GET /api/confide/status
router.get("/status", protect, confideController.checkPendingStatus);

module.exports = router;
