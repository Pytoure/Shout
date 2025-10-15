// backend/routes/notificationRoutes.js
const express = require("express");
const router = express.Router();
const {
  getNotifications,
  markAsRead,
  deleteNotification,
} = require("../controllers/notificationController");
const { protect } = require("../middleware/authMiddleware"); // correction du dossier "middleware"

// -------------------- ROUTES NOTIFICATIONS --------------------

// 🔹 Récupérer toutes les notifications de l'utilisateur
router.get("/", protect, getNotifications);

// 🔹 Marquer une notification comme lue
router.patch("/:id/read", protect, markAsRead);

// 🔹 Supprimer une notification
router.delete("/:id", protect, deleteNotification);

module.exports = router;
