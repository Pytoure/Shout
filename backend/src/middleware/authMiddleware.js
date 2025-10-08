const jwt = require("jsonwebtoken");
const User = require("../models/User");

exports.protect = async (req, res, next) => {
  try {
    let token;

    // 1️⃣ Récupération du token depuis Authorization header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({ success: false, message: "Token manquant" });
    }

    // 2️⃣ Vérification du token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secretkey");

    // 3️⃣ Récupération de l'utilisateur
    const user = await User.findById(decoded.id).select(
      "_id username avatar email gender isOnline"
    );

    if (!user) {
      return res.status(404).json({ success: false, message: "Utilisateur introuvable" });
    }

    // 4️⃣ Marquer l'utilisateur comme en ligne (utile pour Confide)
    if (!user.isOnline) {
      user.isOnline = true;
      await user.save();
    }

    // 5️⃣ Injection dans req.user uniquement des infos nécessaires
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

    // Cas où le token a expiré
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expiré, veuillez vous reconnecter",
      });
    }

    // Cas token invalide
    return res.status(401).json({
      success: false,
      message: "Token invalide",
      error: error.message,
    });
  }
};
