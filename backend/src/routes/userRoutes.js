const express = require("express");
const ctrl = require("../controllers/userController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { imageUpload } = require("../middleware/upload");

const router = express.Router();

router.get("/profile", protect, ctrl.getMe);
router.put("/profile", protect, imageUpload.single("avatar"), ctrl.updateProfile);
router.post("/fcm-token", protect, ctrl.registerFcmToken);
router.post("/push-test", protect, ctrl.testPush);
router.get("/search", optionalAuth, ctrl.searchUsers);
router.put("/settings", protect, ctrl.updateSettings);
router.put("/interests", protect, require("../controllers/engagementController").setInterests);
router.get("/blocked", protect, ctrl.listBlocked);
router.post("/block/:userId", protect, ctrl.toggleBlock);
router.post("/follow/:userId", protect, ctrl.toggleFollow);
router.get("/:id", optionalAuth, ctrl.getUser);

module.exports = router;
