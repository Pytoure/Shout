const jwt = require("jsonwebtoken");
const User = require("../models/User");

const extractToken = (req) => {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
};

const loadUser = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id || decoded._id).select("_id username avatar gender");
  if (!user) return null;
  return {
    id: user._id.toString(),
    username: user.username,
    avatar: user.avatar,
    gender: user.gender,
  };
};

// Exige un utilisateur authentifié.
exports.protect = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: "Authentification requise" });

  try {
    const user = await loadUser(token);
    if (!user) return res.status(401).json({ message: "Session invalide, reconnecte-toi" });
    req.user = user;
    next();
  } catch (err) {
    const expired = err.name === "TokenExpiredError";
    return res.status(401).json({
      message: expired ? "Session expirée, reconnecte-toi" : "Session invalide, reconnecte-toi",
    });
  }
};

// Renseigne req.user si un token valide est fourni, sans bloquer sinon.
exports.optionalAuth = async (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = (await loadUser(token)) || undefined;
    } catch {
      req.user = undefined;
    }
  }
  next();
};
