// Quest defeat screen: "Continue (ad)" gives +5 spawns only on a completed ad; a failed or closed ad leaves the defeat screen open. Needs the test hook, so staging only.
import { launch, blockPlatformSdk, sdkMock, check } from "./helpers.mjs";
export default async function run({ url, mode }) {
  const fails = []; if (mode === "production") return { fails, info: "skipped: the test hook is not in production" };
  const browser = await launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock);
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url); await page.waitForSelector(".ui-cell, #play");
    await page.evaluate(() => { const k = "sweet-merge-babylon-v1"; const s = JSON.parse(localStorage.getItem(k)); s.guide = { ...s.guide, done: true, step: 4, welcomed: true }; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload(); await page.waitForSelector("#play");
    await page.click("#quest"); await page.click('[data-level="1"]'); await page.waitForTimeout(300); if (await page.locator("[data-skip]").count()) await page.click("[data-skip]"); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
    check(fails, await page.evaluate(() => window.__sm?.forceDefeat()), "test hook missing in staging build");
    await page.waitForSelector("[data-cont]");
    const spawns = () => page.evaluate(() => document.querySelector("#lv-spawns")?.textContent);
    for (const mode of ["fail", "close"]) { await page.evaluate((m) => { window.__adFail = m; }, true); await page.click("[data-cont]"); await page.waitForTimeout(400); check(fails, (await page.locator("[data-cont]").count()) === 1 && (await page.locator(".modal-backdrop").count()) === 1 && Number(await spawns()) === 0, `${mode}: defeat screen must stay with no extra spawns`); await page.waitForSelector("[data-cont]:not([disabled])").catch(() => fails.push(`${mode}: continue button not re-enabled`)); }
    await page.evaluate(() => { window.__adFail = false; }); await page.click("[data-cont]"); await page.waitForTimeout(500);
    check(fails, Number(await spawns()) === 5 && (await page.locator(".modal-backdrop").count()) === 0, `completed ad: expected 5 spawns and the popup closed, got ${await spawns()}`);
    check(fails, errors.length === 0, `page errors: ${errors.join("; ")}`);
  } finally { await browser.close(); }
  return { fails };
}
