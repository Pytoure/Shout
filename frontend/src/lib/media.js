// Optimisation des médias Cloudinary : format moderne automatique (AVIF/WebP), qualité
// adaptée et taille réduite à l'affichage. Les URL non Cloudinary sont renvoyées telles quelles.
import { isSlowNetwork } from "./network";

const UPLOAD = "/upload/";
const DPR = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;

function transform(url, parts) {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com") || !url.includes(UPLOAD)) return url;
  const [head, tail] = url.split(UPLOAD);
  // Déjà transformée : on ne double pas les paramètres.
  if (/^[a-z]{1,3}_[^/]*\//.test(tail)) return url;
  return `${head}${UPLOAD}${parts.filter(Boolean).join(",")}/${tail}`;
}

/** Image : largeur d'affichage en pixels CSS. */
export function imageUrl(url, width = 720) {
  const slow = isSlowNetwork();
  return transform(url, ["f_auto", slow ? "q_auto:low" : "q_auto", `w_${Math.round(width * (slow ? 1 : DPR))}`, "c_limit"]);
}

/** Avatar carré recadré sur le visage. */
export function avatarUrl(url, size = 48) {
  return transform(url, ["f_auto", "q_auto", `w_${Math.round(size * DPR)}`, `h_${Math.round(size * DPR)}`, "c_fill", "g_face"]);
}

/** Vidéo : codec et qualité automatiques, largeur limitée. */
export function videoUrl(url, width = 720) {
  const slow = isSlowNetwork();
  return transform(url, ["f_auto", slow ? "q_auto:low" : "q_auto", `w_${slow ? 480 : width}`, "c_limit"]);
}

/** Audio lisible partout (iPhone compris) : Cloudinary convertit le WebM/Opus en MP3. */
export function audioUrl(url) {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/video/upload/")) return url;
  return url.replace(/\.(webm|ogg|oga|opus|wav)(\?.*)?$/i, ".mp3");
}

/** Image d'aperçu (première image) d'une vidéo Cloudinary. */
export function videoPoster(url, width = 720) {
  const poster = transform(url, ["so_0", "f_auto", "q_auto", `w_${width}`, "c_limit"]);
  return poster && poster !== url ? poster.replace(/\.(mp4|mov|webm|m4v)(\?.*)?$/i, ".jpg") : undefined;
}
