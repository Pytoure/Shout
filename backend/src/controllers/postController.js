const Post = require("../models/Post");
const cloudinary = require("../config/cloudinary");

// Créer un post avec média
exports.createPost = async (req, res) => {
  try {
    // ✅ Parser correctement les arrays envoyés par le frontend
    const hashtags = req.body.hashtags
      ? JSON.parse(req.body.hashtags)
      : [];
    const emotions = req.body.emotions
      ? JSON.parse(req.body.emotions)
      : [];

    if (!req.file) {
      return res.status(400).json({ message: "Fichier manquant" });
    }

    const mediaType = req.file.mimetype.startsWith("video") ? "video" : "image";

    const streamUpload = (fileBuffer, type) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: type },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        stream.end(fileBuffer);
      });
    };

    const uploaded = await streamUpload(req.file.buffer, mediaType);

    if (!uploaded || !uploaded.secure_url) {
      return res.status(500).json({ message: "Erreur Cloudinary: pas d'URL retournée" });
    }

    const newPost = new Post({
      userId: req.user._id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      hashtags,
      emotions,
      caption: req.body.caption || "",
    });

    await newPost.save();
    res.status(201).json(newPost);
  } catch (err) {
    console.error("Erreur création post:", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// Récupérer tous les posts avec infos utilisateur
exports.getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    const postsWithUser = posts.map((p) => ({
      _id: p._id,
      user: p.userId,
      hashtags: p.hashtags,
      emotions: p.emotions,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(postsWithUser);
  } catch (err) {
    console.error("Erreur récupération posts:", err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};

// Récupérer posts d’un utilisateur avec infos utilisateur
exports.getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    const postsWithUser = posts.map((p) => ({
      _id: p._id,
      user: p.userId,
      hashtags: p.hashtags,
      emotions: p.emotions,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(postsWithUser);
  } catch (err) {
    console.error("Erreur récupération posts utilisateur:", err);
    res.status(500).json({ message: "Erreur serveur" });
  }
};