// Aperçu : quelques images clés de la composition.
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const out = process.argv[2];
  const times = process.argv.slice(3).map(Number);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto("file://" + path.join(__dirname, "composition.html"));
  await page.evaluate(() => document.fonts.ready);
  for (const t of times) {
    await page.evaluate((x) => window.render(x), t);
    await page.screenshot({ path: `${out}/t${String(t).padStart(5, "0")}.png` });
  }
  await browser.close();
})();
