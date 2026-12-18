// Plays Quest level 5 on Hard but never builds the tier-4 candy its goal needs, so spawns run out. Regression for the missing `goalMet` import: refreshLevelHUD() threw a ReferenceError once a Quest level had 2 or fewer spawns left.
// Headless-browser test (ui.js needs a DOM). Usage:
//   PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node tests/e2e/quest-hud.mjs http://localhost:4173/
// Serve any build of the game first (npx vite build && npx vite preview, or a static server on dist/). Exit code 1 on failure.
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core");
const URL = process.argv[2] || "http://localhost:4173/?debug=1";
const sdkMock = () => { // a platform SDK that always has ads available, so the pre-fail offer can show
  window.CrazyGames = { SDK: { init: async () => {}, environment: "crazygames", ad: { hasAdblock: async () => false, requestAd: (type, cb) => { cb.adStarted?.(); setTimeout(() => (window.__adFail ? cb.adError?.({ code: "unfilled" }) : cb.adFinished?.()), 30); } }, game: { loadingStart() {}, loadingStop() {}, gameplayStart() {}, gameplayStop() {}, addSettingsChangeListener() {}, settings: {} }, data: { getItem: () => null, setItem() {} } } };
};
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page0 = await (await browser.newContext()).newPage(); await page0.addInitScript(sdkMock); await page0.goto(URL); await page0.waitForSelector(".ui-cell");
const seed = await page0.evaluate(() => { const s = JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")); s.levels.unlocked = 30; s.guide.done = true; s.seenIntro = true; return JSON.stringify(s); });
const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } });
await ctx.addInitScript((v) => { if (!localStorage.__seeded) { localStorage.setItem("sweet-merge-babylon-v1", v); localStorage.__seeded = "1"; } }, seed); await ctx.addInitScript(sdkMock);
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(URL); await page.waitForSelector("#play"); await page.click("#quest");
await page.click('[data-level="5"]'); await page.click('[data-diff="hard"]'); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
const board = () => page.locator(".ui-cell:not(.locked)").evaluateAll((els) => els.map((e) => { const m = e.querySelector(".merge-icon"); return m ? Number(/merge-(\d)/.exec(m.className)[1]) : 0; }));
const centre = async (i) => { const b = await page.locator(`.ui-cell[data-index="${i}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (a, b) => { const [ax, ay] = await centre(a); const [bx, by] = await centre(b); await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(80); };
const mergeLowest = async (max = 2) => { for (;;) { const bd = await board(); let pair = null; for (let t = 1; t <= max && !pair; t += 1) { const idx = bd.map((v, i) => (v === t ? i : -1)).filter((i) => i >= 0); if (idx.length > 1) pair = [idx[0], idx[1]]; } if (!pair) return; await drag(...pair); } };
const seen = {}; let guard = 0;
while (guard < 60) {
  guard += 1; await mergeLowest();
  const left = Number(await page.locator("#lv-spawns").textContent());
  if (left <= 2 && !(left in seen)) { await page.waitForTimeout(700); seen[left] = { spawnsText: await page.locator("#lv-spawns").textContent(), label: await page.locator("#lv-spawn").textContent(), offer: await page.locator(".prefail-offer").count() }; }
  if (left === 0 || (await page.locator("#lv-spawn:disabled").count())) break;
  await page.click("#lv-spawn"); await page.waitForTimeout(80);
}
await mergeLowest(7); await page.waitForTimeout(900); // out of spawns: finish any pairs so the level can end
seen[0] = { ...(seen[0] || {}), spawnsText: await page.locator("#lv-spawns").textContent(), label: await page.locator("#lv-spawn").textContent(), endPopup: await page.locator(".modal-backdrop").count() };
await browser.close();
const fails = [];
for (const n of [2, 1, 0]) { const s = seen[n]; if (!s) { fails.push(`never observed ${n} spawns left`); continue; } if (s.spawnsText !== String(n)) fails.push(`HUD shows ${s.spawnsText} at ${n} left`); if (s.label !== `Spawn · ${n}`) fails.push(`spawn button says "${s.label}" at ${n} left`); }
if (!seen[2]?.offer) fails.push("pre-fail offer did not appear at 2 spawns left");
if (!seen[0]?.endPopup) fails.push("no result popup after the last spawn");
if (errors.length) fails.push(`page errors: ${[...new Set(errors)].join("; ")}`);
console.log(JSON.stringify({ seen, errors: [...new Set(errors)] }, null, 1));
if (fails.length) { console.error("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
console.log("PASS: HUD updates and the pre-fail offer appears at 2, 1 and 0 spawns left");
