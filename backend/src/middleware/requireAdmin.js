// Contrôle d'accès par rôle (le rôle est chargé par `protect`).
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ message: "Action non autorisée" });
  next();
};

module.exports = requireRole("admin");
module.exports.requireRole = requireRole;
module.exports.requireStaff = requireRole("moderator", "admin");
