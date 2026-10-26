const express = require("express");
const { getRoom } = require("../controllers/confideController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/rooms/:roomId", protect, getRoom);

module.exports = router;
