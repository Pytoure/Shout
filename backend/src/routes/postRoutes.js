const express = require("express");
const ctrl = require("../controllers/postController");
const comments = require("../controllers/postCommentController");
const userRateLimit = require("../middleware/userRateLimit");
const { protect, optionalAuth } = require("../middleware/authMiddleware");
const { mediaUpload } = require("../middleware/upload");

const router = express.Router();

router.get("/", optionalAuth, ctrl.getPosts);
router.post("/", protect, mediaUpload.array("file", 10), ctrl.createPost);
router.post("/upload-signature", protect, ctrl.getUploadSignature);
router.get("/user/:userId", optionalAuth, ctrl.getUserPosts);
router.post("/react", protect, ctrl.reactToPost);
const viewLimiter = userRateLimit({ windowMs: 60 * 1000, max: 30, message: "Trop de requêtes" });
router.post("/views", protect, viewLimiter, ctrl.recordViews);
router.post("/follow/:userId", protect, ctrl.toggleFollow);
const commentLimiter = userRateLimit({ windowMs: 60 * 1000, max: 10, message: "Doucement 🙂 attends un peu avant de commenter à nouveau" });
router.get("/:id/comments", optionalAuth, comments.list);
router.post("/:id/comments", protect, commentLimiter, comments.create);
router.delete("/comments/:commentId", protect, comments.remove);
router.get("/:id", optionalAuth, ctrl.getPost);
router.delete("/:id", protect, ctrl.deletePost);

module.exports = router;
