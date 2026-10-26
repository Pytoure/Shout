const express = require("express");
const ctrl = require("../controllers/moodController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, ctrl.checkin);
router.get("/", protect, ctrl.listMoods);

module.exports = router;
