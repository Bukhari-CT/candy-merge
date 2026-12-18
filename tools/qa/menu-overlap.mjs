// Release QA: main menu overlap check. For each viewport: does the stage content (speech bubble + cast) overlap the Play button?
import { serveBuild, launch, blockPlatformSdk, sdkMock } from "../../tests/e2e/helpers.mjs";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const OUT = process.env.QA_OUT || path.join(os.tmpdir(), "qa-menu"); fs.mkdirSync(OUT, { recursive: true });
const srv = await serveBuild("production"); const browser = await launch(); let bad = 0;
for (const [w, h] of [[907, 510], [800, 450], [1366, 768], [1920, 1080], [390, 844], [844, 390], [640, 360], [1024, 500], [900, 540], [960, 560]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock); const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  await page.goto(srv.url); await page.waitForSelector("#spawn"); await page.click("#home"); await page.waitForSelector("#play"); await page.waitForTimeout(900);
  const r = await page.evaluate(() => { const q = (s) => document.querySelector(s)?.getBoundingClientRect(); const play = q("#play"); const out = []; const rect = (e) => e.getBoundingClientRect(); const els = [...document.querySelectorAll(".speech, .cast-member, .logo-lockup")].filter((e) => getComputedStyle(e).display !== "none"); for (const e of els) { const b = rect(e); const ov = Math.min(b.bottom, play.bottom) - Math.max(b.top, play.top); const hx = Math.min(b.right, play.right) - Math.max(b.left, play.left); if (ov > 2 && hx > 2) out.push(`${e.className.toString().split(" ").slice(0, 2).join(".")} overlaps Play by ${Math.round(ov)}px`); } return { overlaps: out, speech: !!document.querySelector(".speech") && getComputedStyle(document.querySelector(".speech")).display !== "none" }; });
  console.log(`${r.overlaps.length ? "FAIL" : "PASS"} ${w}x${h}${r.overlaps.length ? " — " + r.overlaps.join("; ") : ""} (speech ${r.speech ? "shown" : "hidden"})`); bad += r.overlaps.length ? 1 : 0;
  await page.screenshot({ path: path.join(OUT, `menu-${w}x${h}.png`) }); await ctx.close();
}
await browser.close(); await srv.close(); console.log(`screenshots: ${OUT}`); process.exit(bad ? 1 : 0);
