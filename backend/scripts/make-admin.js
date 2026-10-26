// Donne un rôle à un compte existant : node scripts/make-admin.js <email ou téléphone> [admin|moderator|user]
require("../src/config/env");
const mongoose = require("mongoose");
const User = require("../src/models/User");

(async () => {
  const [identifier, role = "admin"] = process.argv.slice(2);
  if (!identifier || !User.ROLES.includes(role)) {
    console.error("Usage : node scripts/make-admin.js <email ou téléphone> [admin|moderator|user]");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate({ emailOrPhone: identifier.trim().toLowerCase() }, { role }, { new: true });
  console.log(user ? `✅ ${user.username} est maintenant « ${role} »` : "❌ Aucun compte avec cet identifiant");
  await mongoose.disconnect();
})().catch((err) => {
  console.error("❌", err.message);
  process.exit(1);
});
