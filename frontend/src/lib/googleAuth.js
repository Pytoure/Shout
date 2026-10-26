// « Continuer avec Google » : Firebase Authentication fournit un jeton d'identité,
// que le serveur Shout vérifie avant d'ouvrir sa propre session.
import { t } from "../i18n";
import { getFirebaseApp } from "./firebaseApp";

const NOT_ENABLED = "La connexion avec Google n'est pas encore activée dans Firebase.";
const MESSAGES = {
  "auth/popup-blocked": "Ton navigateur a bloqué la fenêtre Google. Autorise les fenêtres pop-up puis réessaie.",
  "auth/unauthorized-domain": "Ce site n'est pas encore autorisé pour la connexion Google.",
  "auth/operation-not-allowed": NOT_ENABLED,
  "auth/configuration-not-found": NOT_ENABLED,
  "auth/admin-restricted-operation": NOT_ENABLED,
  "auth/invalid-api-key": "La clé Firebase du site est invalide ou restreinte.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "La clé Firebase du site est invalide ou restreinte.",
  "auth/network-request-failed": "Connexion impossible. Vérifie ta connexion internet.",
  "auth/too-many-requests": "Trop de tentatives, réessaie dans quelques minutes",
  "auth/web-storage-unsupported": "Ce navigateur bloque la connexion Google. Ouvre Shout dans Chrome ou Safari.",
  "auth/operation-not-supported-in-this-environment": "Ce navigateur bloque la connexion Google. Ouvre Shout dans Chrome ou Safari.",
};

/** Ouvre la fenêtre Google ; renvoie le jeton d'identité, ou null si la personne a fermé la fenêtre. */
export async function getGoogleIdToken() {
  const app = await getFirebaseApp();
  const { getAuth, GoogleAuthProvider, signInWithPopup, signOut } = await import("firebase/auth");
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const { user } = await signInWithPopup(auth, provider);
    const token = await user.getIdToken();
    // La session Shout prend le relais : on ne garde pas de session Firebase sur l'appareil.
    signOut(auth).catch(() => {});
    return token;
  } catch (err) {
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return null;
    console.error("Connexion Google :", err.code, err.message);
    // Le code d'erreur Firebase est affiché pour pouvoir diagnostiquer un problème de configuration.
    const message = MESSAGES[err.code] ? t(MESSAGES[err.code]) : t("Connexion Google impossible, réessaie.");
    throw new Error(err.code ? `${message} (${err.code.replace("auth/", "")})` : message);
  }
}
