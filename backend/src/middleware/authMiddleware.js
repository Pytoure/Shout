const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { accountBlock, blockMessage } = require("../services/accountStatus");

const ACTIVITY_EVERY_MS = 5 * 60 * 1000;

const extractToken = (req) => {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
};

const loadUser = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id || decoded._id)
    .select("_id username avatar gender role status suspendedUntil suspendReason lastActiveAt")
    .lean();
  if (!user) return null;

  // Activité récente (DAU/WAU/MAU de la console admin), écrite au plus toutes les 5 minutes.
  const now = Date.now();
  if (!user.lastActiveAt || now - new Date(user.lastActiveAt).getTime() > ACTIVITY_EVERY_MS) {
    User.updateOne({ _id: user._id }, { lastActiveAt: new Date(now) }).catch(() => {});
  }

  return {
    id: user._id.toString(),
    username: user.username,
    avatar: user.avatar,
    gender: user.gender,
    role: user.role || "user",
    block: accountBlock(user),
  };
};

const blockedResponse = (res, block) =>
  res.status(403).json({ message: blockMessage(block), code: "account_blocked", status: block.status, until: block.until, reason: block.reason });

// Exige un utilisateur authentifié.
exports.protect = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: "Authentification requise" });

  try {
    const user = await loadUser(token);
    if (!user) return res.status(401).json({ message: "Session invalide, reconnecte-toi" });
    if (user.block) return blockedResponse(res, user.block);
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
      const user = await loadUser(token);
      req.user = user && !user.block ? user : undefined;
    } catch {
      req.user = undefined;
    }
  }
  next();
};
