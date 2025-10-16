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

// --- Créer un ou plusieurs posts avec média ---
exports.createPost = async (req, res) => {
  try {
    if (!req.user?.id)
      return res.status(401).json({ message: "Utilisateur non authentifié" });
    if (!req.files || req.files.length === 0)
      return res.status(400).json({ message: "Aucun fichier envoyé" });

    const tagsFromFront = req.body.tags ? JSON.parse(req.body.tags) : [];
    const emotionsFromFront = req.body.emotions ? JSON.parse(req.body.emotions) : [];
    const caption = req.body.caption || "";

    const postsCreated = [];

    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i];
      const mediaType = file.mimetype.startsWith("video") ? "video" : "image";
      const uploaded = await uploadToCloudinary(file.buffer, mediaType);

      const tags = tagsFromFront.map((t) => ({ label: t, relevance: 1 }));
      const emotions = emotionsFromFront.map((e) => ({ type: e, intensity: 0.5 }));

      const newPost = new Post({
        userId: req.user.id,
        mediaUrl: uploaded.secure_url,
        mediaType,
        caption: i === 0 ? caption : "",
        tags: i === 0 ? tags : [],
        emotions: i === 0 ? emotions : [],
        reactions: [],
      });

      const savedPost = await newPost.save();
      postsCreated.push(savedPost);
    }

    res.status(201).json(postsCreated);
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
      .populate("userId", "username avatar followers");

    const formatted = posts.map((p) => {
      const user = p.userId || null;
      const isFollowed = user ? user.followers.includes(req.user?.id) : false;
      const userReaction = req.user
        ? p.reactions.find((r) => r.userId.toString() === req.user.id)
        : null;

      return {
        _id: p._id,
        user: user
          ? { _id: user._id, username: user.username, avatar: user.avatar, isFollowed }
          : null,
        mediaUrl: p.mediaUrl,
        mediaType: p.mediaType,
        caption: p.caption,
        tags: p.tags,
        emotions: p.emotions,
        reactions: p.reactions || [],
        reactionCounts: p.countReactions(),
        userReaction: userReaction ? { [userReaction.type]: true } : {},
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    });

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
      .populate("userId", "username avatar followers");

    const formatted = posts.map((p) => {
      const user = p.userId || null;
      const isFollowed = user ? user.followers.includes(req.user?.id) : false;
      const userReaction = req.user
        ? p.reactions.find((r) => r.userId.toString() === req.user.id)
        : null;

      return {
        _id: p._id,
        user: user
          ? { _id: user._id, username: user.username, avatar: user.avatar, isFollowed }
          : null,
        mediaUrl: p.mediaUrl,
        mediaType: p.mediaType,
        caption: p.caption,
        tags: p.tags,
        emotions: p.emotions,
        reactions: p.reactions || [],
        reactionCounts: p.countReactions(),
        userReaction: userReaction ? { [userReaction.type]: true } : {},
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error("Erreur récupération posts utilisateur :", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};

// --- Ajouter / Modifier / Supprimer une réaction ---
// Une seule réaction autorisée par utilisateur et par post
exports.reactToPost = async (req, res) => {
  try {
    const { postId, type } = req.body;
    if (!postId || !type)
      return res.status(400).json({ message: "Données manquantes" });

    if (!["like", "empathie", "compassion", "soutien"].includes(type)) {
      return res.status(400).json({ message: "Type de réaction invalide" });
    }

    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post non trouvé" });

    const existingReaction = post.reactions.find(
      (r) => r.userId.toString() === req.user.id
    );

    if (existingReaction) {
      // Si l'utilisateur clique sur la même réaction → on la retire
      if (existingReaction.type === type) {
        post.reactions = post.reactions.filter(
          (r) => r.userId.toString() !== req.user.id
        );
      } else {
        // Sinon on remplace l'ancienne par la nouvelle
        existingReaction.type = type;
      }
    } else {
      // Aucune réaction existante → on en ajoute une
      post.reactions.push({ userId: req.user.id, type });
    }

    await post.save();

    const userReaction = post.reactions.find(
      (r) => r.userId.toString() === req.user.id
    );

    res.json({
      message: "Réaction mise à jour",
      reactions: post.reactions,
      reactionCounts: post.countReactions(),
      userReaction: userReaction ? { [userReaction.type]: true } : {},
    });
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
    if (targetUserId === currentUserId)
      return res.status(400).json({ message: "Impossible de se suivre soi-même" });

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);
    if (!currentUser || !targetUser)
      return res.status(404).json({ message: "Utilisateur introuvable" });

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
