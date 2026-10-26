// Firebase Admin est optionnel : sans identifiants, les push sont simplement désactivés.
const fs = require("fs");
const admin = require("firebase-admin");

const loadServiceAccount = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    return JSON.parse(json);
  }
  const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (filePath && fs.existsSync(filePath)) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  }
  return null;
};

let enabled = false;
try {
  const serviceAccount = loadServiceAccount();
  if (serviceAccount) {
    if (!admin.apps.length) {
      admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    }
    enabled = true;
    console.log("✅ Firebase Admin initialisé");
  } else {
    console.log("ℹ️  Firebase Admin non configuré : notifications push désactivées");
  }
} catch (err) {
  console.error("❌ Configuration Firebase invalide :", err.message);
}

// Firebase Admin sert au push et à la vérification des connexions Google.
module.exports = { admin, isPushEnabled: () => enabled, isFirebaseEnabled: () => enabled };
