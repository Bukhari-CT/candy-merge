// Release QA: run a Quest level with Chrome's frame-rate limit removed (--disable-frame-rate-limit --disable-gpu-vsync) to emulate a high-refresh display.
import { chromium } from "playwright-core";
import { serveBuild, blockPlatformSdk, sdkMock, mergeLowest } from "../../tests/e2e/helpers.mjs";
const srv = await serveBuild("production");
const opts = { args: ["--no-sandbox", "--disable-frame-rate-limit", "--disable-gpu-vsync"], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: process.env.PW_CHANNEL || "chrome" }) };
const browser = await chromium.launch(opts); let ok = true;
const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock); const page = await ctx.newPage(); page.setDefaultTimeout(10000); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(srv.url, { waitUntil: "domcontentloaded" }); await page.waitForSelector("#spawn");
const rate = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n += 1; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
console.log(`rAF rate with limits removed: ${rate.toFixed(0)} Hz (a 60 Hz display gives ~60)`);
// wall-clock behaviour: a 120 s coin boost must count down in real time whatever the frame rate
await page.evaluate(() => { const k = "sweet-merge-babylon-v1"; const s = JSON.parse(localStorage.getItem(k)); s.boostUntil = Date.now() + 120000; s.guide = { ...s.guide, done: true, step: 4, welcomed: true }; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForSelector("#play");
await page.click("#quest"); await page.click('[data-level="1"]'); await page.waitForTimeout(300); if (await page.locator("[data-skip]").count()) await page.click("[data-skip]"); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
const t0 = Date.now(); const left0 = await page.evaluate(() => JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")).boostUntil - Date.now());
for (let i = 0; i < 40 && !(await page.locator(".modal-backdrop").count()); i += 1) { await mergeLowest(page); await page.waitForTimeout(650); if (await page.locator(".modal-backdrop").count()) break; await page.click("#lv-spawn"); await page.waitForTimeout(80); }
const won = (await page.locator(".modal-backdrop").count()) > 0; const wall = Date.now() - t0; const left1 = await page.evaluate(() => JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")).boostUntil - Date.now());
console.log(`Quest level 1 played to the result popup in ${(wall / 1000).toFixed(1)} s wall clock; boost countdown moved ${((left0 - left1) / 1000).toFixed(1)} s (expected ${(wall / 1000).toFixed(1)}); popup=${won}; page errors=${errors.length}`);
ok = rate > 90 && won && errors.length === 0 && Math.abs((left0 - left1) - wall) < 1500;
console.log(ok ? "PASS" : "FAIL"); await browser.close(); await srv.close(); process.exit(ok ? 0 : 1);
