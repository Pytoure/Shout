const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");

// --- Profil ---
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select("-password")
      .populate("followers", "username avatar")
      .populate("following", "username avatar");
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// --- Mise à jour profil + avatar ---
exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

    const { username, birthDate, gender, bio, avatarUrl } = req.body;
    if (username) user.username = username;
    if (birthDate) user.birthDate = birthDate;
    if (gender) user.gender = gender;
    if (bio) user.bio = bio;

    if (req.file) {
      const streamUpload = (buffer) => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "avatars", resource_type: "image" },
            (error, result) => {
              if (error) return reject(error);
              resolve(result);
            }
          );
          streamifier.createReadStream(buffer).pipe(stream);
        });
      };
      const result = await streamUpload(req.file.buffer);
      user.avatar = result.secure_url;
    } else if (avatarUrl) {
      user.avatar = avatarUrl;
    }

    await user.save();
    res.json({ message: "Profil mis à jour", user });
  } catch (error) {
    console.error("Erreur updateProfile:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// --- Follow / Unfollow amélioré ---
exports.toggleFollow = async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const currentUserId = req.user.id;

    if (targetUserId === currentUserId) {
      return res.status(400).json({ message: "Impossible de se suivre soi-même" });
    }

    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);

    if (!currentUser || !targetUser) {
      return res.status(404).json({ message: "Utilisateur introuvable" });
    }

    let actionPerformed = false;
    let following = false;

    // On utilise les méthodes du modèle pour être sûr que la logique est correcte
    if (currentUser.following.includes(targetUser._id)) {
      actionPerformed = await currentUser.unfollow(targetUser);
      following = false;
    } else {
      actionPerformed = await currentUser.follow(targetUser);
      following = true;
    }

    if (!actionPerformed) {
      return res.status(400).json({ message: "Action impossible" });
    }

    res.json({
      message: following ? "Follow effectué" : "Unfollow effectué",
      following,
      followersCount: targetUser.followers.length,
      followingCount: currentUser.following.length,
    });
  } catch (err) {
    console.error("Erreur toggleFollow:", err);
    res.status(500).json({ message: "Erreur serveur", error: err.message });
  }
};
