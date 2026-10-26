const express = require("express");
const ctrl = require("../controllers/postController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { mediaUpload } = require("../middleware/upload");

const router = express.Router();

router.get("/", optionalAuth, ctrl.getPosts);
router.post("/", protect, mediaUpload.array("file", 10), ctrl.createPost);
router.post("/upload-signature", protect, ctrl.getUploadSignature);
router.get("/user/:userId", optionalAuth, ctrl.getUserPosts);
router.post("/react", protect, ctrl.reactToPost);
router.post("/follow/:userId", protect, ctrl.toggleFollow);
router.get("/:id", optionalAuth, ctrl.getPost);
router.delete("/:id", protect, ctrl.deletePost);

module.exports = router;
