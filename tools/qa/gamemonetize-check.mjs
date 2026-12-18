// QA for the GameMonetize build: loads with a faked GameMonetize SDK, no rewarded buttons anywhere, no external requests, no errors.
// Usage: node tools/qa/gamemonetize-check.mjs
import { serveBuild, launch, sdkMock } from "../../tests/e2e/helpers.mjs";
process.env.PLATFORM = "gamemonetize"; // the Vite config reads this to pick the HTML and the game-id define
const srv = await serveBuild("production", "gamemonetize"); const browser = await launch(); const fails = []; const external = new Set();
const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } });
await ctx.route(/api\.gamemonetize\.com\/sdk\.js/, (r) => r.fulfill({ contentType: "text/javascript", body: "window.sdk={showBanner(){window.__banner=(window.__banner||0)+1;SDK_OPTIONS.onEvent({name:'SDK_GAME_PAUSE'});setTimeout(()=>SDK_OPTIONS.onEvent({name:'SDK_GAME_START'}),50);}};setTimeout(()=>SDK_OPTIONS.onEvent({name:'SDK_READY'}),20);" }));
await ctx.route(/sdk\.crazygames\.com|bridge\.playgama\.com/, (r) => { fails.push("build requested another platform's SDK: " + r.request().url()); r.abort(); });
const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
page.on("request", (r) => { const u = new URL(r.url()); if (!["127.0.0.1", "localhost", "api.gamemonetize.com"].includes(u.hostname) && u.protocol.startsWith("http")) external.add(u.hostname); });
await page.goto(srv.url, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".ui-cell, #play"); await page.waitForTimeout(800);
if (!(await page.evaluate(() => document.body.classList.contains("no-ads")))) fails.push("body.no-ads missing: rewarded buttons would show");
await page.evaluate(() => { const k = "sweet-merge-babylon-v1"; const s = JSON.parse(localStorage.getItem(k)); s.guide = { ...s.guide, done: true, step: 4, welcomed: true }; s.coins = 5000; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForSelector("#play");
const adSelectors = "[data-claim2], [data-ad], [data-boost], [data-double], [data-fire-ad], [data-pol-ad], [data-cont], [data-qdouble], .prefail-watch, .cta.ad, .watch";
for (const [btn, label] of [["#m-daily", "daily"], ["#m-shop", "shop"]]) { await page.click(btn); await page.waitForTimeout(350); const n = await page.locator(adSelectors).evaluateAll((els) => els.filter((e) => e.offsetParent !== null && getComputedStyle(e).display !== "none").length); if (n) fails.push(`${label}: ${n} rewarded buttons visible`); await page.locator(".modal-backdrop .close-x, .modal-backdrop [data-close]").first().click().catch(() => {}); await page.waitForTimeout(200); }
await page.click("#quest"); await page.click('[data-level="1"]'); await page.waitForTimeout(300); if (await page.locator("[data-skip]").count()) await page.click("[data-skip]"); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
const bannerCalls = await page.evaluate(() => window.__banner || 0); if (bannerCalls) fails.push("an interstitial was shown inside a Quest level or in the first 90 s");
if (errors.length) fails.push("page errors: " + errors.join("; ")); if (external.size) fails.push("external requests: " + [...external].join(", "));
console.log(fails.length ? "FAIL\n - " + fails.join("\n - ") : "PASS: GameMonetize build loads, no rewarded buttons, no other-platform SDK, no external requests except the SDK (faked here)");
await browser.close(); await srv.close(); process.exit(fails.length ? 1 : 0);
