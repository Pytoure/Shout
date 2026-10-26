const express = require("express");
const ctrl = require("../controllers/commentController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const userRateLimit = require("../middleware/userRateLimit");

const router = express.Router();
const commentLimiter = userRateLimit({ windowMs: 60 * 1000, max: 8, message: "Doucement 🙂 attends un peu avant de répondre à nouveau" });

router.get("/shouts/:id/comments", optionalAuth, ctrl.listComments);
router.post("/shouts/:id/comments", protect, commentLimiter, ctrl.createComment);
router.delete("/comments/:commentId", protect, ctrl.deleteComment);

module.exports = router;
