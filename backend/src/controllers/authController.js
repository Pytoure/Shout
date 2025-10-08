const User = require("../models/User");
const jwt = require("jsonwebtoken");

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET || "secretkey", { expiresIn: "30d" });

// -------------------- INSCRIPTION --------------------
exports.registerUser = async (req, res) => {
  try {
    const { username, emailOrPhone, birthDate, gender, password } = req.body;

    const existingUser = await User.findOne({ emailOrPhone });
    if (existingUser) return res.status(400).json({ message: "Utilisateur déjà existant" });

    const user = await User.create({ username, emailOrPhone, birthDate, gender, password });
    user.isOnline = true;
    await user.save();

    res.status(201).json({
      user: { id: user._id, username: user.username, emailOrPhone: user.emailOrPhone, gender: user.gender },
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// -------------------- CONNEXION --------------------
exports.loginUser = async (req, res) => {
  try {
    const { emailOrPhone, password } = req.body;

    const user = await User.findOne({ emailOrPhone });
    if (!user) return res.status(400).json({ message: "Utilisateur introuvable" });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(400).json({ message: "Mot de passe incorrect" });

    // Met à jour le statut
    user.isOnline = true;
    await user.save();

    res.status(200).json({
      user: { id: user._id, username: user.username, emailOrPhone: user.emailOrPhone, gender: user.gender },
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};

// -------------------- DÉCONNEXION --------------------
exports.logoutUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });

    user.isOnline = false;
    user.pendingRequest = null; // nettoie la demande éventuelle
    await user.save();

    res.status(200).json({ message: "Déconnexion réussie" });
  } catch (error) {
    res.status(500).json({ message: "Erreur serveur", error: error.message });
  }
};
