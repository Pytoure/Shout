const Post = require("../models/Post");
const cloudinary = require("../config/cloudinary");

// Fonction pour extraire les paires #tag @emotion depuis une légende
const parseTags = (caption) => {
  const regex = /(#\w+)\s+(@\w+)/g;
  const tags = [];
  let match;
  while ((match = regex.exec(caption)) !== null) {
    tags.push({ tag: match[1], emotion: match[2] });
  }
  return tags;
};

// Créer un post avec média
exports.createPost = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Fichier manquant" });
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

    // Extraire tags depuis la légende
    const tags = parseTags(req.body.caption || "");

    // Créer et sauvegarder le post
    const newPost = new Post({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      caption: req.body.caption || "",
      tags, // tableau {tag, emotion}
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
      tags: p.tags,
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
      tags: p.tags,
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
