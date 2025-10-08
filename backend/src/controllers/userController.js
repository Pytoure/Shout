const User = require("../models/User");
const cloudinary = require("../config/cloudinary"); // Assure-toi que cloudinary.js est dans config/
const streamifier = require("streamifier");

// Récupérer le profil
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// Mettre à jour le profil + avatar
exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });

    const { username, birthDate, gender, bio, avatarUrl } = req.body;
    if (username) user.username = username;
    if (birthDate) user.birthDate = birthDate;
    if (gender) user.gender = gender;
    if (bio) user.bio = bio;

    // Si un fichier avatar est uploadé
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
    } 
    // Si avatar prédéfini choisi
    else if (avatarUrl) {
      user.avatar = avatarUrl;
    }

    await user.save();
    res.json({ message: "Profil mis à jour", user });
  } catch (error) {
    console.error("Erreur updateProfile:", error);
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};
