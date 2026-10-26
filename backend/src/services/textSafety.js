// Filtre léger des insultes dans les échos publics, et détection des signaux de détresse.
const normalize = (text = "") =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " "); // apostrophes comprises : « d'en finir » → « d en finir »

const ABUSIVE = [
  // fr
  "connard", "connasse", "salope", "pute", "encule", "fils de pute", "ta gueule", "nique ta", "suicide toi", "va crever",
  "va te pendre", "sale noir", "sale arabe", "pd", "tapette", "batard", "grosse vache",
  // en
  "fuck you", "bitch", "slut", "whore", "retard", "faggot", "kill yourself", "kys", "go die", "nigger",
];

const DISTRESS = [
  // fr
  "suicide", "me suicider", "me tuer", "en finir", "plus envie de vivre", "envie de mourir", "mettre fin a mes jours",
  "me faire du mal", "scarifier", "me scarifie",
  // en
  "kill myself", "end my life", "want to die", "suicidal", "self harm", "cut myself", "no reason to live",
];

const hasPhrase = (text, list) => {
  const t = ` ${normalize(text).replace(/\s+/g, " ")} `;
  return list.some((w) => t.includes(` ${w} `));
};

const containsAbuse = (text) => hasPhrase(text, ABUSIVE);
const showsDistress = (text) => hasPhrase(text, DISTRESS);

module.exports = { containsAbuse, showsDistress, normalize };
