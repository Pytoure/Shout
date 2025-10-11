const Post = require("../models/Post");
const cloudinary = require("../config/cloudinary");

// Créer un post avec média
exports.createPost = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Fichier manquant" });
    }

        // Parse hashtags et émotions de manière sûre
    let hashtags = [];
    let emotions = [];

    try {
      hashtags = typeof req.body.hashtags === "string"
        ? JSON.parse(req.body.hashtags)
        : Array.isArray(req.body.hashtags)
        ? req.body.hashtags
        : [];
    } catch {
      hashtags = [];
    }

    try {
      emotions = typeof req.body.emotions === "string"
        ? JSON.parse(req.body.emotions)
        : Array.isArray(req.body.emotions)
        ? req.body.emotions
        : [];
    } catch {
      emotions = [];
    }
    const mediaType = req.file.mimetype.startsWith("video") ? "video" : "image";

    // Upload vers Cloudinary
    const streamUpload = (fileBuffer, type) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: type },
          (error, result) => {
            if (error) return reject(error);
            resolve(result);
          }
        );
        stream.end(fileBuffer);
      });
    };

    const uploaded = await streamUpload(req.file.buffer, mediaType);
    if (!uploaded || !uploaded.secure_url) {
      return res.status(500).json({ message: "Erreur Cloudinary : pas d'URL retournée" });
    }

    // Créer et sauvegarder le post
    const newPost = new Post({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      hashtags,
      emotions,
      caption: req.body.caption || "",
    });

    const savedPost = await newPost.save();
    res.status(201).json(savedPost);
  } catch (err) {
    console.error("Erreur création post :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// Récupérer tous les posts avec infos utilisateur
exports.getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    res.json(posts.map(p => ({
      _id: p._id,
      user: p.userId,
      hashtags: p.hashtags,
      emotions: p.emotions,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })));
  } catch (err) {
    console.error("Erreur récupération posts :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// Récupérer posts d’un utilisateur avec infos utilisateur
exports.getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    res.json(posts.map(p => ({
      _id: p._id,
      user: p.userId,
      hashtags: p.hashtags,
      emotions: p.emotions,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })));
  } catch (err) {
    console.error("Erreur récupération posts utilisateur :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};
