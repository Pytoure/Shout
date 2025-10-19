const jwt = require("jsonwebtoken");
const User = require("../models/User");

exports.protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Token manquant" });
    }

    const token = authHeader.split(" ")[1];

    // Vérification du token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: err.name === "TokenExpiredError"
          ? "Token expiré, veuillez vous reconnecter"
          : "Token invalide",
      });
    }

    // Récupération de l'utilisateur
    const userId = decoded.id || decoded._id; // <-- correction ici
    const user = await User.findById(userId).select(
      "_id username avatar email gender isOnline"
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "Utilisateur introuvable" });
    }

    // Injection dans req.user
    req.user = {
      id: user._id,
      username: user.username,
      avatar: user.avatar,
      email: user.email,
      gender: user.gender,
    };

    next();
  } catch (error) {
    console.error("Erreur authMiddleware:", error.message);
    res.status(500).json({
      success: false,
      message: "Erreur interne du serveur",
    });
  }
};
