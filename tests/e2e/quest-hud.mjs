// Plays Quest level 5 on Hard but never builds the tier-4 candy its goal needs, so spawns run out.
// Regression for the missing `goalMet` import: refreshLevelHUD() threw a ReferenceError once a Quest level had 2 or fewer spawns left.
import { launch, newGamePage, seedSave, sdkMock, mergeLowest, boardOf } from "./helpers.mjs";
export default async function run({ url }) {
const browser = await launch(); const seed = await seedSave(browser, url);
const { page, errors } = await newGamePage(browser, url, seed);
await page.click("#quest");
await page.click('[data-level="5"]'); await page.click('[data-diff="hard"]'); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
const seen = {}; let guard = 0;
while (guard < 60) {
  guard += 1; await mergeLowest(page, 2);
  const left = Number(await page.locator("#lv-spawns").textContent());
  if (left <= 2 && !(left in seen)) { await page.waitForTimeout(700); seen[left] = { spawnsText: await page.locator("#lv-spawns").textContent(), label: await page.locator("#lv-spawn").textContent(), offer: await page.locator(".prefail-offer").count() }; }
  if (left === 0 || (await page.locator("#lv-spawn:disabled").count())) break;
  await page.click("#lv-spawn"); await page.waitForTimeout(80);
}
await mergeLowest(page, 7); await page.waitForTimeout(900); // out of spawns: finish any pairs so the level can end
await page.waitForSelector(".modal-backdrop", { timeout: 4000 }).catch(() => {}); // the result popup opens shortly after the last merge settles
seen[0] = { ...(seen[0] || {}), spawnsText: await page.locator("#lv-spawns").textContent(), label: await page.locator("#lv-spawn").textContent(), endPopup: await page.locator(".modal-backdrop").count() };
await browser.close();
const fails = [];
for (const n of [2, 1, 0]) { const s = seen[n]; if (!s) { fails.push(`never observed ${n} spawns left`); continue; } if (s.spawnsText !== String(n)) fails.push(`HUD shows ${s.spawnsText} at ${n} left`); if (s.label !== `Spawn · ${n}`) fails.push(`spawn button says "${s.label}" at ${n} left`); }
if (!seen[2]?.offer) fails.push("pre-fail offer did not appear at 2 spawns left");
if (!seen[0]?.endPopup) fails.push("no result popup after the last spawn");
if (errors.length) fails.push(`page errors: ${[...new Set(errors)].join("; ")}`);
return { fails, info: seen };
}
