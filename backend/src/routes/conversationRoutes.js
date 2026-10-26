const express = require("express");
const ctrl = require("../controllers/conversationController");
const { protect } = require("../middleware/authMiddleware");
const userRateLimit = require("../middleware/userRateLimit");

const router = express.Router();
const messageLimiter = userRateLimit({ windowMs: 60 * 1000, max: 30, message: "Tu envoies trop de messages, patiente un instant" });
const startLimiter = userRateLimit({ windowMs: 60 * 60 * 1000, max: 20, message: "Trop de nouvelles conversations, réessaie plus tard" });

router.use(protect);
router.get("/", ctrl.listConversations);
router.get("/unread", ctrl.unreadSummary);
router.post("/", startLimiter, ctrl.startConversation);
router.get("/:id", ctrl.getConversation);
router.get("/:id/messages", ctrl.listMessages);
router.post("/:id/messages", messageLimiter, ctrl.sendMessage);
router.post("/:id/accept", ctrl.acceptRequest);
router.post("/:id/read", ctrl.markRead);
router.delete("/:id", ctrl.removeConversation);

module.exports = router;
