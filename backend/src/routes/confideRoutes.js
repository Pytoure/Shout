// backend/routes/confideRoutes.js
const express = require("express");
const router = express.Router();
const confideController = require("../controllers/confideController");
const { protect } = require("../middleware/authMiddleware");

// -------------------- ROUTES CONFIDE --------------------

// 🔹 Connexion à un pair disponible selon émotion et genre préféré
// POST /api/confide/connect
router.post("/connect", protect, confideController.connectToPair);

// 🔹 Répondre à une demande de confidences (accept/refuse)
// POST /api/confide/respond
router.post("/respond", protect, confideController.respondToRequest);

// 🔹 Récupérer toutes les demandes en attente pour l'utilisateur connecté
// GET /api/confide/pending
router.get("/pending", protect, confideController.getPendingRequests);

// 🔹 Vérifier l'état d'une demande en attente (fallback frontend)
// GET /api/confide/status
router.get("/status", protect, confideController.checkPendingStatus);

// -------------------- ROUTES MESSAGES --------------------

// 🔹 Envoyer un message à un pair
// POST /api/confide/send
router.post("/send", protect, confideController.sendMessage);

// 🔹 Récupérer les messages échangés avec un pair spécifique
// GET /api/confide/messages/:pairId
router.get("/messages/:pairId", protect, confideController.getMessages);

// -------------------- ROUTES ANONYMAT --------------------

// 🔹 Demande d’anonymat pour se confier sans révéler son identité
// POST /api/confide/anonymity/request
router.post("/anonymity/request", protect, confideController.requestAnonymity);

// 🔹 Lever l’anonymat après l’échange
// POST /api/confide/anonymity/reveal
router.post("/anonymity/reveal", protect, confideController.revealAnonymity);

module.exports = router;
