// Makes public/og.jpg from the hero. With `npm run build && npm run preview` running, in another terminal:
// `npm i --no-save playwright-core && node scripts/og.mjs`. CHROME, SITE, and OUT change where from and to.
import { chromium } from "playwright-core";

const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const site = process.env.SITE ?? "http://127.0.0.1:4321/";
const out = process.env.OUT ?? new URL("../public/og.jpg", import.meta.url).pathname;

const browser = await chromium.launch({ executablePath: chrome });
// The card shows the night sky, whatever the system running this prefers.
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: "dark" });
await page.goto(site, { waitUntil: "networkidle" });
await page.addStyleTag({ content: `
  .bar, .island-slot, .actions, .skip, .kicker, .status, .motion { display: none !important; }
  .hero { min-height: 630px !important; height: 630px; --water: 120px !important; }
  .hero-in { padding-top: 64px !important; padding-bottom: 168px !important; justify-content: flex-end; }
  .hero-copy { margin-top: 0 !important; }
  h1 { font-size: 104px !important; }
  .lead { font-size: 30px !important; max-width: 900px !important; margin-top: 26px !important; color: rgb(246 248 255 / 0.82) !important; text-wrap: balance !important; }
  .og-brand { position: absolute; top: 56px; left: var(--pad); display: flex; align-items: center; gap: 14px;
    color: #f6f8ff; font: 700 34px/1 var(--font); letter-spacing: -0.03em; }
  .og-brand svg { width: 44px; height: 44px; }
  .og-oae { position: absolute; top: 60px; right: var(--pad); padding: 10px 18px; border-radius: 999px;
    color: #f6f8ff; font: 600 20px/1 var(--font); background: rgb(246 248 255 / 0.1);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.2), inset 0 0 0 1px rgb(255 255 255 / 0.08); }
` });
await page.evaluate(() => {
  const hero = document.querySelector(".hero-in");
  // The mark's gradients are found by id: the clone gets ids of its own, as the bar is hidden.
  const mark = document.querySelector(".brand svg").cloneNode(true);
  for (const el of mark.querySelectorAll("[id]")) el.id = `og-${el.id}`;
  for (const el of mark.querySelectorAll("*")) {
    for (const name of ["fill", "stroke", "mask", "clip-path", "href", "xlink:href"]) {
      const value = el.getAttribute(name);
      if (value && value.includes("#")) el.setAttribute(name, value.replace(/#([\w-]+)/g, "#og-$1"));
    }
  }
  const brand = document.createElement("div");
  brand.className = "og-brand";
  brand.append(mark, "Starfen");
  const oae = document.createElement("div");
  oae.className = "og-oae";
  oae.textContent = "Open Agent Environment";
  hero.append(brand, oae);
  window.dispatchEvent(new Event("resize"));
});
await page.waitForTimeout(2500);
await page.screenshot({ path: out, type: "jpeg", quality: 82, clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
