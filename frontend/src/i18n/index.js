// Traduction légère : le français sert de clé (comme gettext), l'anglais est un dictionnaire.
// La langue est fixée au chargement ; en changer recharge l'application.
import EN from "./en";

export const LANGUAGES = [
  { key: "fr", label: "Français" },
  { key: "en", label: "English" },
];

const detect = () => {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "fr" || saved === "en") return saved;
  } catch {
    /* stockage indisponible */
  }
  const nav = (typeof navigator !== "undefined" && (navigator.languages?.[0] || navigator.language)) || "fr";
  return nav.toLowerCase().startsWith("fr") ? "fr" : "en";
};

export const lang = detect();
export const locale = lang === "en" ? "en-US" : "fr-FR";

if (typeof document !== "undefined") document.documentElement.lang = lang;

const missing = new Set();

/**
 * t("Bonjour {name}", { name }) → texte traduit avec variables.
 */
export function t(text, vars) {
  let out = text;
  if (lang === "en") {
    if (EN[text] !== undefined) out = EN[text];
    else if (process.env.NODE_ENV === "development" && !missing.has(text)) {
      missing.add(text);
      console.warn("[i18n] traduction manquante :", text);
    }
  }
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
  return out;
}

/** Choisit la forme singulier/pluriel (la clé est la forme française). */
export const tp = (n, one, many, vars = {}) => t(n > 1 ? many : one, { n, ...vars });

export function setLanguage(next) {
  try {
    localStorage.setItem("lang", next);
  } catch {
    /* ignoré */
  }
  window.location.reload();
}

export const timezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
})();
