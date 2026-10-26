// « Continuer avec Google » : Firebase Authentication fournit un jeton d'identité,
// que le serveur Shout vérifie avant d'ouvrir sa propre session.
import { t } from "../i18n";
import { getFirebaseApp } from "./firebaseApp";

const MESSAGES = {
  "auth/popup-blocked": "Ton navigateur a bloqué la fenêtre Google. Autorise les fenêtres pop-up puis réessaie.",
  "auth/unauthorized-domain": "Ce site n'est pas encore autorisé pour la connexion Google.",
  "auth/operation-not-allowed": "La connexion avec Google n'est pas encore disponible",
  "auth/network-request-failed": "Connexion impossible. Vérifie ta connexion internet.",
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
    throw new Error(t(MESSAGES[err.code] || "Connexion Google impossible, réessaie."));
  }
}
