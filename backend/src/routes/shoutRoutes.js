const express = require("express");
const ctrl = require("../controllers/shoutController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { audioUpload } = require("../middleware/upload");

const router = express.Router();

router.get("/", optionalAuth, ctrl.getShouts);
router.post("/", protect, audioUpload.single("audio"), ctrl.createShout);
router.get("/user/:id", optionalAuth, ctrl.getUserShouts);
router.get("/resonance", optionalAuth, ctrl.getResonance);
router.post("/:id/comments-toggle", protect, ctrl.toggleComments);
router.post("/react/:id", protect, ctrl.reactToShout);
router.get("/:id", optionalAuth, ctrl.getShout);
router.delete("/:id", protect, ctrl.deleteShout);

module.exports = router;
