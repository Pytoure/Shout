// Garde-fou : aucun secret ne doit être versionné (le dépôt est public).
const test = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
let files = [];
try {
  files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
} catch {
  // Hors d'un dépôt git (archive de déploiement) : rien à vérifier.
}

const FORBIDDEN_NAMES = [/(^|\/)\.env$/, /(^|\/)\.env\.(?!example$)[^/]+$/, /serviceAccount[^/]*\.json$/i, /firebase-adminsdk[^/]*\.json$/i, /\.(pem|p12)$/];
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /"type":\s*"service_account"/,
  /mongodb(\+srv)?:\/\/[^:\s"'<>]+:[^@\s"'<>]+@/,
  /cloudinary:\/\/\d+:[^@\s]+@/,
];

test("aucun fichier de secrets n'est suivi par git", () => {
  const bad = files.filter((f) => FORBIDDEN_NAMES.some((re) => re.test(f)));
  assert.deepStrictEqual(bad, []);
});

test("aucune clé privée ni chaîne de connexion dans le code versionné", () => {
  const bad = [];
  for (const f of files) {
    if (f.includes("node_modules/") || /\.(png|jpe?g|gif|webp|ico|mp3|mp4|woff2?|ttf)$/i.test(f)) continue;
    const full = path.join(root, f);
    let text;
    try {
      if (fs.statSync(full).size > 2_000_000) continue;
      text = fs.readFileSync(full, "utf8");
    } catch {
      continue;
    }
    if (SECRET_PATTERNS.some((re) => re.test(text)) && !f.endsWith("noSecrets.test.js")) bad.push(f);
  }
  assert.deepStrictEqual(bad, []);
});
