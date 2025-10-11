const Post = require("../models/Post");
const cloudinary = require("../config/cloudinary");

// --- Extraction automatique des paires #tag @emotion ---
const parseTags = (caption) => {
  if (!caption || typeof caption !== "string") return [];

  // Ce regex capture #tag suivi de @emotion (espaces optionnels)
  const regex = /#([\p{L}\p{N}_]+)\s*@([\p{L}\p{N}_]+)/gu;
  const tags = [];
  let match;

  while ((match = regex.exec(caption)) !== null) {
    tags.push({
      tag: match[1],
      emotion: match[2],
    });
  }

  // Si aucun match complet (#tag @emotion), on capture juste les #tag seuls
  if (tags.length === 0) {
    const singleTagRegex = /#([\p{L}\p{N}_]+)/gu;
    let singleMatch;
    while ((singleMatch = singleTagRegex.exec(caption)) !== null) {
      tags.push({ tag: singleMatch[1], emotion: null });
    }
  }

  return tags;
};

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

    // --- Extraction automatique des tags ---
    const tags = parseTags(req.body.caption);

    // --- Création du post ---
    const newPost = new Post({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      caption: req.body.caption || "",
      tags, // tableau { tag, emotion }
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
      tags: p.tags,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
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
      tags: p.tags,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts utilisateur :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};
