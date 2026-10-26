const User = require("../models/User");

module.exports = async function requireAdmin(req, res, next) {
  const user = await User.findById(req.user?.id).select("role").lean();
  if (user?.role !== "admin") return res.status(403).json({ message: "Action non autorisée" });
  next();
};
