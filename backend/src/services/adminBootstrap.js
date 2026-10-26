// Promotion des comptes listés dans ADMIN_EMAILS, au démarrage du serveur.
// Comparaison insensible à la casse : les anciens comptes ont pu être créés avec des majuscules.
const User = require("../models/User");
const { bootstrapAdmins } = require("./accountStatus");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function promoteBootstrapAdmins() {
  const ids = bootstrapAdmins();
  for (const id of ids) {
    try {
      const { matchedCount, modifiedCount } = await User.updateOne(
        { emailOrPhone: { $regex: `^${escapeRegex(id)}$`, $options: "i" } },
        { $set: { role: "admin" } }
      );
      if (!matchedCount) console.warn(`⚠️  ADMIN_EMAILS : aucun compte Shout avec l'identifiant « ${id} »`);
      else console.log(`👑 ADMIN_EMAILS : « ${id} » est admin${modifiedCount ? " (promu)" : ""}`);
    } catch (err) {
      console.error("❌ ADMIN_EMAILS :", err.message);
    }
  }
}

module.exports = { promoteBootstrapAdmins };
