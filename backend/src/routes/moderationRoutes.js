const express = require("express");
const ctrl = require("../controllers/moderationController");
const { protect } = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const userRateLimit = require("../middleware/userRateLimit");

const router = express.Router();
const reportLimiter = userRateLimit({ windowMs: 60 * 60 * 1000, max: 30, message: "Trop de signalements, réessaie plus tard" });

router.post("/reports", protect, reportLimiter, ctrl.createReport);
router.get("/admin/reports", protect, requireAdmin, ctrl.listReports);
router.post("/admin/reports/:id/resolve", protect, requireAdmin, ctrl.resolveReport);

module.exports = router;
