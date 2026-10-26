const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const userRateLimit = require("../middleware/userRateLimit");
const ctrl = require("../controllers/circleController");

const router = express.Router();
const createLimiter = userRateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: "Trop de cercles créés, réessaie plus tard" });
const messageLimiter = userRateLimit({ windowMs: 60 * 1000, max: 20, message: "Doucement 🙂 laisse un peu de place aux autres" });

router.use(protect);
router.get("/", ctrl.listCircles);
router.post("/", createLimiter, ctrl.createCircle);
router.get("/:id", ctrl.getCircle);
router.patch("/:id", ctrl.updateCircle);
router.delete("/:id", ctrl.closeCircle);
router.post("/:id/join", ctrl.joinCircle);
router.post("/:id/leave", ctrl.leaveCircle);
router.get("/:id/messages", ctrl.listMessages);
router.post("/:id/messages", messageLimiter, ctrl.sendMessage);
router.delete("/:id/messages/:messageId", ctrl.deleteMessage);
router.post("/:id/members/:alias/:action", ctrl.moderateMember);

module.exports = router;
