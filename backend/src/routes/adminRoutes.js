const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { requireRole, requireStaff } = require("../middleware/requireAdmin");
const ctrl = require("../controllers/adminController");
const moderation = require("../controllers/moderationController");

const router = express.Router();
const adminOnly = requireRole("admin");

// Toute la console exige un membre de l'équipe (modérateur ou admin).
router.use(protect, requireStaff);

router.get("/overview", ctrl.overview);
router.get("/realtime", ctrl.realtime);

router.get("/reports", ctrl.listReports);
router.post("/reports/:id/resolve", moderation.resolveReport);

router.get("/users", ctrl.listUsers);
router.get("/users/:id", ctrl.getUser);
router.post("/users/:id/suspend", ctrl.suspendUser);
router.post("/users/:id/restore", ctrl.restoreUser);
router.post("/users/:id/hide-content", ctrl.hideAllContent);
router.post("/users/:id/role", adminOnly, ctrl.setRole);

router.get("/content", ctrl.listContent);
router.post("/content/:type/:id/:action", ctrl.moderateContent);

router.get("/audit", ctrl.auditLog);

router.get("/system", adminOnly, ctrl.system);
router.get("/announcements", adminOnly, ctrl.listAnnouncements);
router.post("/announcements", adminOnly, ctrl.announce);

module.exports = router;
