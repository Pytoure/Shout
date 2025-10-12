const Post = require("../models/Post");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");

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

// --- Créer un post avec média ---
exports.createPost = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: "Utilisateur non authentifié" });
    if (!req.file) return res.status(400).json({ message: "Fichier manquant" });

    const mediaType = req.file.mimetype.startsWith("video") ? "video" : "image";
    const uploaded = await uploadToCloudinary(req.file.buffer, mediaType);

    const tags = req.body.tags ? JSON.parse(req.body.tags) : [];
    const emotions = req.body.emotions ? JSON.parse(req.body.emotions) : [];

    const newPost = new Post({
      userId: req.user.id,
      mediaUrl: uploaded.secure_url,
      mediaType,
      caption: req.body.caption || "",
      tags,
      emotions,
      reactions: [],
    });

    const savedPost = await newPost.save();
    res.status(201).json(savedPost);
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

    const formatted = posts.map(p => ({
      _id: p._id,
      user: p.userId || null,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      tags: p.tags,
      emotions: p.emotions,
      reactions: p.reactions || [],
      reactionCounts: p.countReactions(),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Récupérer posts d’un utilisateur ---
exports.getUserPosts = async (req, res) => {
  try {
    const posts = await Post.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .populate("userId", "username avatar");

    const formatted = posts.map(p => ({
      _id: p._id,
      user: p.userId || null,
      mediaUrl: p.mediaUrl,
      mediaType: p.mediaType,
      caption: p.caption,
      tags: p.tags,
      emotions: p.emotions,
      reactions: p.reactions || [],
      reactionCounts: p.countReactions(),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts utilisateur :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Ajouter / Modifier / Supprimer une réaction ---
exports.reactToPost = async (req, res) => {
  try {
    const { postId, type } = req.body;
    if (!postId || !type) return res.status(400).json({ message: "Données manquantes" });
    if (!["like", "empathie", "compassion", "soutien"].includes(type)) {
      return res.status(400).json({ message: "Type de réaction invalide" });
    }

    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post non trouvé" });

    await post.addOrUpdateReaction(req.user.id, type);

    res.json({ message: "Réaction mise à jour", reactions: post.reactions, reactionCounts: post.countReactions() });
  } catch (err) {
    console.error("Erreur réaction post :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Follow / Unfollow utilisateur ---
exports.toggleFollow = async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const currentUserId = req.user.id;
    if (targetUserId === currentUserId) return res.status(400).json({ message: "Impossible de se suivre soi-même" });

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);
    if (!currentUser || !targetUser) return res.status(404).json({ message: "Utilisateur introuvable" });

    const isFollowing = currentUser.following.includes(targetUserId);

    if (isFollowing) {
      currentUser.following.pull(targetUserId);
      targetUser.followers.pull(currentUserId);
    } else {
      currentUser.following.push(targetUserId);
      targetUser.followers.push(currentUserId);
    }

    await currentUser.save();
    await targetUser.save();

    res.json({
      message: isFollowing ? "Unfollow effectué" : "Follow effectué",
      following: !isFollowing,
      followersCount: targetUser.followers.length,
      followingCount: currentUser.following.length,
    });
  } catch (err) {
    console.error("Erreur follow/unfollow :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};
