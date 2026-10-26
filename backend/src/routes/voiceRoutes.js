const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { voiceUpload } = require("../middleware/upload");
const userRateLimit = require("../middleware/userRateLimit");
const ctrl = require("../controllers/voiceController");

const router = express.Router();
const voiceLimiter = userRateLimit({ windowMs: 10 * 60 * 1000, max: 30, message: "Trop de messages vocaux, réessaie dans quelques minutes" });

router.post("/", protect, voiceLimiter, voiceUpload.single("audio"), ctrl.uploadVoice);

module.exports = router;
