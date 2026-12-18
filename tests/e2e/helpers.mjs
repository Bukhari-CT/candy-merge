// Shared helpers for the headless-browser tests. No hard-coded paths:
//  - builds the game with vite (staging mode = every feature flag on, production mode = every flag off) into a temp dir and serves it with vite preview
//  - launches the system Chrome ("chrome" channel); set CHROME=/path/to/chrome or PW_CHANNEL=msedge to override
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { build, preview } from "vite";
import { chromium } from "playwright-core";

export async function serveBuild(mode, platform = "crazygames") {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), `sweet-merge-${mode}-`));
  await build({ mode, logLevel: "error", build: { outDir, emptyOutDir: true }, define: { __PLATFORM__: JSON.stringify(platform) } });
  const server = await preview({ mode, logLevel: "error", build: { outDir }, preview: { port: 0, strictPort: false, host: "127.0.0.1" } });
  const url = server.resolvedUrls.local[0];
  return { dist: outDir, url: `${url}?debug=1`, close: async () => { await server.close(); fs.rmSync(outDir, { recursive: true, force: true }); } };
}
// The real platform SDK scripts are blocked so the mock below is the only SDK the page sees (and tests never touch the network).
export const blockPlatformSdk = (ctx) => ctx.route(/sdk\.crazygames\.com|bridge\.playgama\.com/, (route) => route.abort());
export const launch = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : { channel: process.env.PW_CHANNEL || "chrome", args: ["--no-sandbox"] });

// A platform SDK mock where rewarded ads complete, unless window.__adFail is set. window.__ads records every request type.
export const sdkMock = () => {
  window.__ads = [];
  window.CrazyGames = { SDK: { init: async () => {}, environment: "crazygames", ad: { hasAdblock: async () => false, requestAd: (type, cb) => { window.__ads.push(type); cb.adStarted?.(); setTimeout(() => (window.__adFail ? cb.adError?.({ code: "unfilled" }) : cb.adFinished?.()), 30); } }, game: { loadingStart() {}, loadingStop() {}, gameplayStart() {}, gameplayStop() {}, addSettingsChangeListener() {}, settings: {} }, data: { getItem: () => null, setItem() {} } } };
};

// A saved game with every Quest level unlocked and the welcome guide finished, taken from a real first load.
export async function seedSave(browser, url) {
  const c0 = await browser.newContext(); await blockPlatformSdk(c0); const page = await c0.newPage(); await page.addInitScript(sdkMock); await page.goto(url); await page.waitForSelector(".ui-cell");
  const seed = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")); s.levels.unlocked = 30; s.guide.done = true; s.seenIntro = true; return JSON.stringify(s); });
  await page.context().close(); return seed;
}
export async function newGamePage(browser, url, seed, viewport = { width: 907, height: 510 }, extra = {}) {
  const ctx = await browser.newContext({ viewport, ...extra }); await blockPlatformSdk(ctx);
  await ctx.addInitScript((v) => { if (!localStorage.__seeded) { localStorage.setItem("sweet-merge-babylon-v1", v); localStorage.__seeded = "1"; } }, seed); await ctx.addInitScript(sdkMock);
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url); await page.waitForSelector("#play"); return { page, ctx, errors };
}
export const boardOf = (page) => page.locator(".ui-cell:not(.locked)").evaluateAll((els) => els.map((e) => { if (/\b(sour|fog)/.test(e.className)) return 0; /* patch and fog cells cannot be merged */ const m = e.querySelector(".merge-icon"); return m ? Number(/merge-(\d)/.exec(m.className)[1]) : 0; }));
export async function dragCells(page, a, b) {
  const c = async (i) => { const r = await page.locator(`.ui-cell[data-index="${i}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [ax, ay] = await c(a); const [bx, by] = await c(b); await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(70);
}
// Merge pairs of tier <= max, lowest tier first, until none are left.
export async function mergeLowest(page, max = 7) { for (let guard = 0; guard < 60; guard += 1) { if (await page.locator(".modal-backdrop").count()) return; const bd = await boardOf(page); let pair = null; for (let t = 1; t <= max && !pair; t += 1) { const idx = bd.map((v, i) => (v === t ? i : -1)).filter((i) => i >= 0); if (idx.length > 1) pair = [idx[0], idx[1]]; } if (!pair) return; await dragCells(page, ...pair); } }
export const check = (fails, cond, msg) => { if (!cond) fails.push(msg); };
