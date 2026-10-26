// Charge les variables d'environnement une seule fois, avant tout autre module.
const dotenv = require("dotenv");

dotenv.config();

const required = ["MONGO_URI", "JWT_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`❌ Variables d'environnement manquantes : ${missing.join(", ")}`);
  process.exit(1);
}

const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "https://shout-frontend-3xlt.onrender.com").split(","),
  "http://localhost:3000",
]
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

module.exports = {
  isProd: process.env.NODE_ENV === "production",
  port: process.env.PORT || 5000,
  jwtSecret: process.env.JWT_SECRET,
  allowedOrigins,
};
