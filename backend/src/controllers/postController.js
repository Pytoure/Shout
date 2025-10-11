const Post = require("../models/Post");
const cloudinary = require("../config/cloudinary");

// --- Créer un post avec média ---
exports.createPost = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Fichier manquant" });
    }

    const mediaType = req.file.mimetype.startsWith("video") ? "video" : "image";

    // --- Upload vers Cloudinary ---
    const uploadToCloudinary = (fileBuffer, type) => {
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

    const uploaded = await uploadToCloudinary(req.file.buffer, mediaType);
    if (!uploaded?.secure_url) {
      return res.status(500).json({ message: "Erreur Cloudinary : pas d'URL retournée" });
    }

    // --- Traitement optionnel des tags/émotions (pour IA future) ---
    const tags = req.body.tags ? JSON.parse(req.body.tags) : [];
    const emotions = req.body.emotions ? JSON.parse(req.body.emotions) : [];

    // --- Création du post ---
    const newPost = new Post({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      caption: req.body.caption || "",
      tags,
      emotions,
    });

    const savedPost = await newPost.save();
    return res.status(201).json(savedPost);
  } catch (err) {
    console.error("Erreur création post :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Récupérer tous les posts ---
exports.getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    const formatted = posts.map((p) => ({
      _id: p._id,
      user: p.userId,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      tags: p.tags,
      emotions: p.emotions,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Récupérer les posts d’un utilisateur ---
exports.getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    const formatted = posts.map((p) => ({
      _id: p._id,
      user: p.userId,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      tags: p.tags,
      emotions: p.emotions,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts utilisateur :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};
