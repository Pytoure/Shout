// backend/config/firebase.js
const admin = require("firebase-admin");
const path = require("path");

// ⚠️ Utiliser une variable d'environnement pour la clé si possible
//    Cela évite de mettre le fichier JSON dans le dépôt
const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
  path.join(__dirname, "serviceAccountKey.json");

let serviceAccount;
try {
  serviceAccount = require(serviceAccountPath);
} catch (err) {
  console.error(
    "❌ Impossible de charger le fichier serviceAccountKey.json pour Firebase.",
    err
  );
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  console.log("✅ Firebase Admin initialisé");
}

module.exports = admin;
