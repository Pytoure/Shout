const express = require("express");
const ctrl = require("../controllers/notificationController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.get("/", ctrl.getNotifications);
router.patch("/read-all", ctrl.markAllAsRead);
router.patch("/:id/read", ctrl.markAsRead);
router.delete("/:id", ctrl.deleteNotification);

module.exports = router;
