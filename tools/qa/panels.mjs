// Release QA: Upgrades and Town panels (needs an unlocked-panels save) at three viewports. Screenshots to $QA_OUT.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { serveBuild, launch, blockPlatformSdk, sdkMock } from "../../tests/e2e/helpers.mjs";
const OUT = process.env.QA_OUT || path.join(os.tmpdir(), "qa-panels"); fs.mkdirSync(OUT, { recursive: true });
const srv = await serveBuild("production"); const browser = await launch(); let bad = 0;
const boot = await browser.newContext(); await blockPlatformSdk(boot); await boot.addInitScript(sdkMock); const bp = await boot.newPage(); await bp.goto(srv.url, { waitUntil: "domcontentloaded" }); await bp.waitForSelector("#spawn"); await bp.waitForTimeout(500);
const seed = await bp.evaluate(() => { const s = JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")); Object.assign(s, { coins: 25000, gems: 40, level: 14 }); s.guide = { ...s.guide, done: true, step: 4, welcomed: true }; return JSON.stringify(s); }); await boot.close();
for (const [w, h, mobile] of [[907, 510, false], [800, 450, false], [390, 844, true]]) for (const panel of ["upgrades", "town"]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock);
  await ctx.addInitScript((v) => { if (!sessionStorage.__s) { localStorage.setItem("sweet-merge-babylon-v1", v); sessionStorage.__s = "1"; } }, seed);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); await page.goto(srv.url, { waitUntil: "domcontentloaded" }); await page.waitForSelector("#play, #spawn"); if (await page.locator("#play").count()) await page.click("#play", { force: true }); await page.waitForSelector("#spawn");
  const id = panel === "upgrades" ? "#n-upgrades, #n-up, #n-upgrade" : "#n-town, #n-build";
  const btn = page.locator(id).first(); if (!(await btn.count())) { console.log(`FAIL ${w}x${h} ${panel}: nav button not found (ids tried: ${id})`); bad += 1; await ctx.close(); continue; }
  await btn.click(); await page.waitForSelector(".modal"); await page.waitForTimeout(600);
  const r = await page.evaluate(() => { const m = document.querySelector(".modal"); const b = m.getBoundingClientRect(); const body = m.querySelector(".modal-body, .scroll"); const clipped = [...m.querySelectorAll("button, b, span, h3")].filter((e) => { if (e.closest(".scroll, .modal-body")) return false; const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1); }).length; const rowsOver = [...m.querySelectorAll("button, .row-main b")].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent.trim().slice(0, 20)); const sb = m.querySelector(".modal-body"); return { modal: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)], fits: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, scrollable: sb ? sb.scrollHeight > sb.clientHeight + 2 : false, clipped, rowsOver, title: m.querySelector("h2, .modal-title, header")?.textContent.trim().slice(0, 20) }; });
  const ok = r.fits && !r.clipped && !r.rowsOver.length; if (!ok) bad += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${w}x${h} ${panel}: modal ${r.modal} fits=${r.fits} scrolls=${r.scrollable} clippedOutsideScroller=${r.clipped} truncatedText=${JSON.stringify(r.rowsOver)}`);
  await page.screenshot({ path: path.join(OUT, `${panel}-${w}x${h}.png`) }); await ctx.close();
}
await browser.close(); await srv.close(); console.log(`screenshots: ${OUT}`); process.exit(bad ? 1 : 0);
