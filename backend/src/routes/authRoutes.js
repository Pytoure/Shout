const express = require("express");
const { registerUser, loginUser, logoutUser, googleAuth } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const rateLimit = require("../middleware/rateLimit");

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Trop de tentatives, réessaie dans quelques minutes",
});

router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);
router.post("/google", authLimiter, googleAuth);
router.post("/logout", protect, logoutUser);

module.exports = router;
