// Regression: with localStorage blocked (sandboxed / third-party iframes) the game must still load and be playable.
import { launch, blockPlatformSdk, sdkMock, check } from "./helpers.mjs";
export default async function run({ url }) {
  const fails = []; const browser = await launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock);
    await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } }); });
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url); await page.waitForSelector(".ui-cell, #play").catch(() => fails.push("game never left the loading screen with localStorage blocked"));
    if (await page.locator("#spawn").count()) { await page.click("#spawn"); await page.waitForTimeout(250); }
    check(fails, errors.length === 0, `page errors: ${errors.join("; ")}`);
  } finally { await browser.close(); }
  return { fails };
}
