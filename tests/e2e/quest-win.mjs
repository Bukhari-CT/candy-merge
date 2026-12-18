// Quest win screen: "Double coins (ad)" with mocked completed and failed ads. Flag on (staging) shows it; flag off (production) must not.
import { launch, newGamePage, seedSave, mergeLowest, check } from "./helpers.mjs";
export default async function run({ url, mode }) {
  const fails = []; const info = {};
  const browser = await launch(); const seed = await seedSave(browser, url);
  const { page, errors } = await newGamePage(browser, url, seed);
  await page.click("#quest"); await page.click('[data-level="1"]'); await page.waitForTimeout(300); if (await page.locator("[data-skip]").count()) { await page.click("[data-skip]"); await page.waitForTimeout(200); } await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
  for (let i = 0; i < 40 && !(await page.locator(".modal-backdrop").count()); i += 1) { await mergeLowest(page); await page.waitForTimeout(650); if (await page.locator(".modal-backdrop").count() || await page.locator("#lv-spawn:disabled").count()) break; await page.click("#lv-spawn"); await page.waitForTimeout(80); }
  await page.waitForSelector(".modal-backdrop [data-map]", { timeout: 5000 });
  const coins = async () => (await page.locator("#coins").textContent()).trim();
  const btn = page.locator("[data-qdouble]");
  if (mode === "production") {
    check(fails, (await btn.count()) === 0, "flag off: the Quest win screen must not show the double button");
    check(fails, (await page.evaluate(() => window.__ads.length)) === 0, "flag off: no ad requested");
  } else {
    check(fails, (await btn.count()) === 1, "flag on: double button missing on the win screen");
    const label = await btn.textContent(); const extra = Number(/\+(\d+)/.exec(label)?.[1]); info.label = label.trim();
    const popupCoins = Number(/\+(\d+)/.exec((await page.locator(".reward-line").first().textContent()))?.[1]);
    check(fails, extra === popupCoins && extra > 0, `button shows +${extra}, level paid +${popupCoins}`);
    const before = Number(await coins());
    await page.evaluate(() => { window.__adFail = true; }); await btn.click(); await page.waitForTimeout(250);          // failed ad
    check(fails, Number(await coins()) === before, "failed ad changed the coin total");
    check(fails, (await btn.count()) === 1 && !(await btn.isDisabled()), "button should stay available after a failed ad");
    check(fails, await page.locator("[data-map]").isEnabled() && (await page.locator("[data-nextlv]").isEnabled()), "Map/Next level must keep working after a failed ad");
    await page.evaluate(() => { window.__adFail = false; }); await btn.click(); await page.waitForTimeout(300);          // completed ad
    check(fails, Number(await coins()) === before + extra, `completed ad should add exactly ${extra} (had ${before}, now ${await coins()})`);
    check(fails, (await btn.count()) === 0, "offer must disappear after it was used (one offer per clear)");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")).coins);
    check(fails, saved === before + extra, "doubled coins were not saved");
    check(fails, (await page.evaluate(() => window.__ads)).every((t) => t === "rewarded"), "only rewarded ads may be requested");
    const clip = await page.evaluate(() => { const vw = innerWidth, vh = innerHeight; return [".modal", "[data-map]", "[data-nextlv]"].map((s) => { const r = document.querySelector(".modal-backdrop " + s)?.getBoundingClientRect(); return r && (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) ? s : null; }).filter(Boolean); });
    check(fails, !clip.length, `clipped: ${clip}`);
  }
  await page.click("[data-nextlv]"); await page.waitForTimeout(400);
  check(fails, (await page.locator("[data-go]").count()) === 1, "Next level did not open the next level intro");
  check(fails, !errors.length, `page errors: ${errors}`);
  await browser.close(); return { fails, info };
}
