// Rendu de la vidéo de lancement.
// - 30 i/s avec flou de mouvement réel : 4 sous-images par image (obturateur 180°), fusionnées par ffmpeg
// - rendu en parallèle par segments, puis assemblage sans réencodage
// - deux mixages : complet (-14 LUFS, standard TikTok/Reels) et « voix off » (musique abaissée sur chaque réplique)
// Usage : node render.js <dossier de sortie> [--fast]   (--fast : sans flou de mouvement, pour vérifier)
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const FPS = 30;
const fast = process.argv.includes("--fast");
const SUB = fast ? 1 : 4;
const SHUTTER = 0.5; // fraction d'image pendant laquelle l'« obturateur » est ouvert
const out = path.resolve(process.argv[2] || ".");
const WORKERS = Math.max(1, Math.min(3, os.cpus().length - 1));
fs.mkdirSync(out, { recursive: true });

function encodeSegment(file) {
  const filters = SUB > 1 ? [`tmix=frames=${SUB}`, `select='eq(mod(n\\,${SUB})\\,${SUB - 1})'`, `setpts=N/${FPS}/TB`] : [];
  return spawn("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS * SUB), "-c:v", "mjpeg", "-i", "-",
    ...(filters.length ? ["-vf", filters.join(",")] : []),
    "-r", String(FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p",
    "-profile:v", "high", "-g", String(FPS * 2), file,
  ], { stdio: ["pipe", "inherit", "inherit"] });
}

async function renderRange(browser, from, to, file, label) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto("file://" + path.join(__dirname, "composition.html"));
  await page.evaluate(() => document.fonts.ready);
  const ff = encodeSegment(file);
  for (let k = from; k < to; k += 1) {
    for (let j = 0; j < SUB; j += 1) {
      const offset = SUB > 1 ? (j / (SUB - 1) - 0.5) * SHUTTER : 0;
      const t = Math.max(0, (k + offset) / FPS);
      await page.evaluate((x) => window.render(x), t);
      const jpg = await page.screenshot({ type: "jpeg", quality: 94 });
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    if ((k - from) % 120 === 0) console.log(`${label} : image ${k - from}/${to - from}`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  await page.close();
}

(async () => {
  console.log("🎵 Bande-son…");
  execFileSync("node", [path.join(__dirname, "soundtrack.js"), out], { stdio: "inherit" });

  const browser = await chromium.launch();
  const probe = await browser.newPage();
  await probe.goto("file://" + path.join(__dirname, "composition.html"));
  const duration = await probe.evaluate(() => window.DURATION);
  await probe.close();
  const frames = Math.round(duration * FPS);
  const per = Math.ceil(frames / WORKERS);
  const parts = Array.from({ length: WORKERS }, (_, i) => ({ from: i * per, to: Math.min(frames, (i + 1) * per), file: path.join(out, `part${i}.mp4`) }));

  console.log(`🎬 ${frames} images × ${SUB} sous-images, ${WORKERS} rendus en parallèle…`);
  await Promise.all(parts.map((p, i) => renderRange(browser, p.from, p.to, p.file, `segment ${i + 1}`)));
  await browser.close();

  const list = path.join(out, "parts.txt");
  fs.writeFileSync(list, parts.map((p) => `file '${p.file}'`).join("\n"));
  const silent = path.join(out, "shout-launch-sans-son.mp4");
  execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", silent]);
  parts.forEach((p) => fs.unlinkSync(p.file));
  fs.unlinkSync(list);

  // Mixages finaux normalisés (loudnorm, crête vraie -1 dB)
  const mux = (wav, lufs, name) =>
    execFileSync("ffmpeg", [
      "-y", "-hide_banner", "-loglevel", "error", "-i", silent, "-i", path.join(out, wav),
      "-af", `loudnorm=I=${lufs}:TP=-1:LRA=11`, "-ar", "48000",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", path.join(out, name),
    ]);
  mux("mix.wav", -14, "shout-launch.mp4");
  mux("mix-voix-off.wav", -20, "shout-launch-pret-pour-voix-off.mp4");
  console.log("✅ Terminé :", out);
})();
