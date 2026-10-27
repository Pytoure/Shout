// Liens de partage enrichis : collés dans WhatsApp, Instagram, Messenger… ils s'affichent avec une
// grande image (vidéo, photo, shout, profil, cercle). Le serveur sert l'aperçu, puis redirige vers l'app.
import { toast } from "react-toastify";
import { SOCKET_URL } from "./api";
import { t } from "../i18n";

const RULES = [
  [/^\/shout\/([a-f0-9]{24})/, "s"],
  [/^\/post\/([a-f0-9]{24})/, "p"],
  [/^\/videos\?v=([a-f0-9]{24})/, "p"],
  [/^\/u\/([a-f0-9]{24})/, "u"],
  [/^\/cercles\/([a-f0-9]{24})/, "c"],
];

/** Chemin de l'app → lien de partage avec aperçu (sinon lien direct vers l'app). */
export function shareUrl(path) {
  for (const [re, kind] of RULES) {
    const m = path.match(re);
    if (m) return `${SOCKET_URL}/s/${kind}/${m[1]}`;
  }
  return `${window.location.origin}${path}`;
}

export async function shareLink(path, title = "Shout") {
  const url = shareUrl(path);
  try {
    if (navigator.share) await navigator.share({ title, url });
    else {
      await navigator.clipboard.writeText(url);
      toast(t("Lien copié dans le presse-papiers"));
    }
  } catch {
    /* partage annulé */
  }
}

export async function copyLink(path) {
  try {
    await navigator.clipboard.writeText(shareUrl(path));
    toast(t("Lien copié"));
  } catch {
    /* presse-papiers indisponible */
  }
}
