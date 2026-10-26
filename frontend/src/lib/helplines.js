// Lignes d'écoute et numéros d'urgence par pays.
// À faire vérifier régulièrement : un numéro erroné dans une situation de crise est grave.
export const HELPLINES = {
  FR: { name: "France", emergency: "112 / 15", lines: [{ label: "Numéro national de prévention du suicide", phone: "3114" }, { label: "SOS Amitié", phone: "09 72 39 40 50" }] },
  BE: { name: "Belgique", emergency: "112", lines: [{ label: "Centre de Prévention du Suicide", phone: "0800 32 123" }] },
  CH: { name: "Suisse", emergency: "144", lines: [{ label: "La Main Tendue", phone: "143" }] },
  CA: { name: "Canada", emergency: "911", lines: [{ label: "Ligne de crise suicide", phone: "988" }] },
  US: { name: "United States", emergency: "911", lines: [{ label: "Suicide & Crisis Lifeline", phone: "988" }] },
  GB: { name: "United Kingdom", emergency: "999", lines: [{ label: "Samaritans", phone: "116 123" }] },
  SN: { name: "Sénégal", emergency: "SAMU 1515 · Police 17", lines: [] },
};

// Fuseau horaire → pays (approximation pour proposer les bons numéros par défaut).
const TZ_COUNTRY = {
  "Europe/Paris": "FR", "Europe/Brussels": "BE", "Europe/Zurich": "CH", "Africa/Dakar": "SN",
  "Europe/London": "GB", "America/Toronto": "CA", "America/Montreal": "CA", "America/Vancouver": "CA",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US",
};

export function guessCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
    const region = (navigator.language || "").split("-")[1]?.toUpperCase();
    if (region && HELPLINES[region]) return region;
  } catch {
    /* ignoré */
  }
  return null;
}

export const FIND_A_HELPLINE = "https://findahelpline.com";
