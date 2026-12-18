// Release QA: a save written by the previously shipped build (static folder given as argv[2]) must load unchanged in the current builds.
// Usage: node tools/qa/old-save.mjs <path-to-old-build-folder>
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
import { serveBuild, launch, blockPlatformSdk, sdkMock, mergeLowest } from "../../tests/e2e/helpers.mjs";
const oldDir = path.resolve(process.argv[2]); const KEY = "sweet-merge-babylon-v1";
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const oldSrv = http.createServer((q, r) => { const f = path.join(oldDir, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!f.startsWith(oldDir) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", mime[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1");
await new Promise((r) => oldSrv.once("listening", r)); const oldUrl = `http://127.0.0.1:${oldSrv.address().port}/`;
const browser = await launch(); const results = []; const rec = (n, p, d) => { results.push(p); console.log(`${p ? "PASS" : "FAIL"} ${n}${d ? " — " + d : ""}`); };
const mk = async (url) => { const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock); const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = []; page.on("pageerror", (e) => errors.push(String(e))); await page.goto(url); await page.waitForSelector(".ui-cell, #play"); return { ctx, page, errors }; };
// 1. play the OLD build: spawn, merge, deliver an order, then read what it wrote
const old = await mk(oldUrl); const { page } = old;
for (let i = 0; i < 12; i += 1) { await page.click("#spawn").catch(() => {}); await page.waitForTimeout(120); await mergeLowest(page, 3); }
await page.waitForTimeout(800); // let it persist
const played = await page.evaluate((k) => localStorage.getItem(k), KEY); await old.ctx.close();
const prog = JSON.parse(played); Object.assign(prog, { coins: 48210, gems: 63, level: 14 }); prog.upgrades = { income: 3, spawn: 2, luck: 1, shield: 1 }; prog.guide = { ...prog.guide, step: 4, done: true };
for (const fixture of [["played-in-old-build", played], ["progressed-variant", JSON.stringify(prog)]]) { const before = fixture[1]; console.log("== fixture:", fixture[0]);
const sv = JSON.parse(before); console.log("save:", JSON.stringify({ coins: sv.coins, gems: sv.gems, level: sv.level, xp: sv.xp, upgrades: sv.upgrades, cells: sv.board?.filter(Boolean).length, guide: sv.guide, keys: Object.keys(sv).length }));
for (const platform of ["crazygames", "playgama"]) for (const mode of ["production", "staging"]) {
  const srv = await serveBuild(mode, platform); const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock);
  await ctx.addInitScript(([k, v]) => { if (!sessionStorage.__seed) { localStorage.setItem(k, v); sessionStorage.__seed = "1"; } }, [KEY, before]);
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); const errors = []; p.on("pageerror", (e) => errors.push(String(e))); await p.goto(srv.url); await p.waitForSelector(".ui-cell, #play"); await p.waitForTimeout(1500);
  const after = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY));
  const same = (k) => JSON.stringify(after[k]) === JSON.stringify(sv[k]);
  rec(`[${platform}/${mode}] board, level, xp, upgrades, buildings preserved`, ["board", "level", "xp", "upgrades", "buildings"].filter((k) => k in sv).every(same), ["board", "level", "xp", "upgrades", "buildings"].filter((k) => k in sv && !same(k)).join(","));
  rec(`[${platform}/${mode}] coins and gems not lost`, after.coins >= sv.coins && after.gems >= sv.gems, `coins ${sv.coins}->${after.coins} gems ${sv.gems}->${after.gems}`);
  rec(`[${platform}/${mode}] no new top-level save fields`, Object.keys(after).every((k) => k in sv), Object.keys(after).filter((k) => !(k in sv)).join(","));
  rec(`[${platform}/${mode}] no page errors`, errors.length === 0, errors.join("; "));
  await ctx.close(); await srv.close();
}
}
// fresh profile in both builds
for (const platform of ["crazygames", "playgama"]) { const srv = await serveBuild("production", platform); const f = await mk(srv.url); await f.page.waitForTimeout(800); const s = JSON.parse(await f.page.evaluate((k) => localStorage.getItem(k), KEY)); rec(`[${platform}] fresh profile starts`, s.coins >= 0 && f.errors.length === 0, `coins=${s.coins} gems=${s.gems}`); await f.ctx.close(); await srv.close(); }
await browser.close(); oldSrv.close(); console.log(`${results.filter(Boolean).length}/${results.length} passed`); process.exit(results.every(Boolean) ? 0 : 1);
