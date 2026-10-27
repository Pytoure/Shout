// Rendu de la vidéo : chaque image est calculée par la composition puis encodée par ffmpeg.
// Usage : node render.js <dossier de sortie>   (nécessite playwright et ffmpeg)
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const path = require("path");

const FPS = 30;
const out = path.resolve(process.argv[2] || ".");

(async () => {
  execFileSync("node", [path.join(__dirname, "soundtrack.js"), path.join(out, "soundtrack.wav")], { stdio: "inherit" });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto("file://" + path.join(__dirname, "composition.html"));
  await page.evaluate(() => document.fonts.ready);
  const duration = await page.evaluate(() => window.DURATION);
  const frames = Math.round(duration * FPS);

  const silent = path.join(out, "shout-launch-sans-son.mp4");
  const ff = spawn("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high",
    "-movflags", "+faststart", silent,
  ], { stdio: ["pipe", "inherit", "inherit"] });

  for (let i = 0; i < frames; i += 1) {
    await page.evaluate((t) => window.render(t), i / FPS);
    const jpg = await page.screenshot({ type: "jpeg", quality: 95 });
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`image ${i}/${frames}`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  await browser.close();

  // Version finale avec la bande-son (AAC 192 kb/s).
  execFileSync("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error", "-i", silent, "-i", path.join(out, "soundtrack.wav"),
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
    path.join(out, "shout-launch.mp4"),
  ], { stdio: "inherit" });
  console.log("✅", path.join(out, "shout-launch.mp4"));
})();
