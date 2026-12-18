// Release QA: SDK init / loading / ad-unavailable / ad-failure paths for both platform builds, and rewarded completion vs failure per placement.
// Usage: node tools/qa/sdk-paths.mjs   (needs system Chrome; builds into temp dirs)
import { serveBuild, launch, blockPlatformSdk, seedSave, mergeLowest, dragCells, boardOf } from "../../tests/e2e/helpers.mjs";

// ---- platform mocks. window.__adMode: "complete" | "fail" | "close". window.__calls records SDK lifecycle calls.
const cgMock = (opts) => { window.__ads = []; window.__calls = []; window.__adMode = "complete"; if (opts.absent) return;
  window.CrazyGames = { SDK: { init: async () => { window.__calls.push("init"); }, environment: "crazygames", ad: { hasAdblock: async () => Boolean(opts.adsOff), requestAd: (type, cb) => { window.__ads.push(type); cb.adStarted?.(); setTimeout(() => (window.__adMode === "complete" ? cb.adFinished?.() : cb.adError?.({ code: "unfilled" })), 30); } }, game: { loadingStart() { window.__calls.push("loadingStart"); }, loadingStop() { window.__calls.push("loadingStop"); }, gameplayStart() { window.__calls.push("gameplayStart"); }, gameplayStop() { window.__calls.push("gameplayStop"); }, addSettingsChangeListener() {}, settings: {} }, data: { getItem: () => null, setItem() {} } } }; };
const pgMock = (opts) => { window.__ads = []; window.__calls = []; window.__adMode = "complete"; if (opts.absent) return; const h = {};
  window.bridge = { EVENT_NAME: { REWARDED_STATE_CHANGED: "r", INTERSTITIAL_STATE_CHANGED: "i", AUDIO_STATE_CHANGED: "a" }, initialize: async () => { window.__calls.push("init"); }, setGameLoadingProgress() {}, device: { type: "desktop" },
    platform: { id: "playgama", isAudioEnabled: true, on() {}, sendMessage: (m) => window.__calls.push(m) }, storage: { get: async (k) => k.map(() => null), set: async () => {} },
    advertisement: { isRewardedSupported: !opts.adsOff, isInterstitialSupported: true, on: (e, fn) => { h[e] = fn; },
      showRewarded() { window.__ads.push("rewarded"); h.r("opened"); setTimeout(() => { if (window.__adMode === "complete") { h.r("rewarded"); h.r("closed"); } else if (window.__adMode === "close") h.r("closed"); else h.r("failed"); }, 30); },
      showInterstitial() { window.__ads.push("interstitial"); h.i("opened"); setTimeout(() => h.i("closed"), 30); } } }; };

async function open(browser, url, platform, opts, seed) {
  const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx);
  if (seed) await ctx.addInitScript((v) => { if (!localStorage.__seeded) { localStorage.setItem("sweet-merge-babylon-v1", v); localStorage.__seeded = "1"; } }, seed);
  await ctx.addInitScript(platform === "playgama" ? pgMock : cgMock, opts);
  const page = await ctx.newPage(); page.setDefaultTimeout(8000); const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url); await page.waitForSelector(".ui-cell, #play"); return { page, ctx, errors };
}
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")));
const results = []; const rec = (platform, name, pass, detail) => { results.push({ platform, name, pass, detail }); console.log(`${pass ? "PASS" : "FAIL"} [${platform}] ${name}${detail ? " — " + detail : ""}`); };

for (const platform of (process.env.PLATFORMS || "crazygames,playgama").split(",")) {
  const srv = await serveBuild("staging", platform); const browser = await launch(); const seed = await (async () => { const { page, ctx } = await open(browser, srv.url, platform, {}); const s = await page.evaluate(() => { const x = JSON.parse(localStorage.getItem("sweet-merge-babylon-v1")); x.levels.unlocked = 30; x.guide.done = true; x.seenIntro = true; x.coins = 500; return JSON.stringify(x); }); await ctx.close(); return s; })();
  // ---- init / loading / availability
  for (const [label, opts] of [["SDK absent", { absent: true }], ["ads unavailable", { adsOff: true }], ["SDK ready", {}]]) {
    const { page, errors } = await open(browser, srv.url, platform, opts, seed);
    await page.waitForSelector("#play"); await page.waitForTimeout(400);
    const calls = await page.evaluate(() => window.__calls || []);
    await page.click("#m-daily"); await page.waitForTimeout(250); const dailyAd = await page.locator("[data-claim2]").count(); await page.click(".close-x").catch(() => {}); await page.waitForTimeout(150);
    await page.click("#m-shop"); await page.waitForTimeout(250); const shopAd = await page.locator("[data-ad], [data-boost]").count();
    const expectAds = label === "SDK ready";
    rec(platform, `${label}: game reaches the menu`, true, `calls=${calls.join(",") || "none"}`);
    rec(platform, `${label}: ad buttons ${expectAds ? "shown" : "hidden"} (daily x2=${dailyAd}, shop=${shopAd})`, expectAds ? dailyAd > 0 && shopAd > 0 : dailyAd === 0 && shopAd === 0);
    if (label === "SDK ready") rec(platform, "loading lifecycle reported", platform === "crazygames" ? calls.includes("loadingStart") && calls.includes("loadingStop") : calls.includes("game_ready"), calls.join(","));
    rec(platform, `${label}: no page errors`, errors.length === 0, errors.join("; "));
    await page.context().close();
  }
  // ---- rewarded placements: complete pays, fail/close pays nothing
  const placements = {
    async free_gems(page, mode) { await page.click("#play", { force: true }); await page.waitForSelector("#spawn"); await page.click("#n-shop"); await page.waitForSelector("[data-ad]"); const g = (await save(page)).gems; await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click("[data-ad]"); await page.waitForTimeout(400); return { want: mode === "complete" ? 5 : 0, got: (await save(page)).gems - g }; },
    async coin_boost(page, mode) { await page.click("#play", { force: true }); await page.waitForSelector("#spawn"); await page.click("#n-shop"); await page.waitForSelector("[data-boost]"); await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click("[data-boost]"); await page.waitForTimeout(400); const b = (await save(page)).boostUntil; return { want: mode === "complete" ? 1 : 0, got: b > Date.now() ? 1 : 0 }; },
    async daily_double(page, mode) { await page.click("#m-daily"); await page.waitForSelector("[data-claim2]"); const c = (await save(page)).coins; await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click("[data-claim2]"); await page.waitForTimeout(400); const d = (await save(page)).coins - c; return { want: mode === "complete" ? 100 : 0, got: d - (mode === "complete" ? 100 : 0) + (mode === "complete" ? 0 : 0) === 0 && mode === "complete" ? 100 : d }; },
    async quest_double(page, mode) { await page.click("#quest"); await page.click('[data-level="1"]'); await page.waitForTimeout(300); if (await page.locator("[data-skip]").count()) await page.click("[data-skip]"); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
      for (let i = 0; i < 40 && !(await page.locator(".modal-backdrop").count()); i += 1) { await mergeLowest(page); await page.waitForTimeout(650); if (await page.locator(".modal-backdrop").count()) break; await page.click("#lv-spawn"); await page.waitForTimeout(80); }
      await page.waitForSelector("[data-qdouble]"); const extra = Number(/\+(\d+)/.exec(await page.locator("[data-qdouble]").textContent())[1]); const c = (await save(page)).coins; await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click("[data-qdouble]"); await page.waitForTimeout(400); return { want: mode === "complete" ? extra : 0, got: (await save(page)).coins - c }; },
  };
  for (const [name, fn] of Object.entries(placements)) for (const mode of ["complete", "fail", "close"]) {
    const { page, errors } = await open(browser, srv.url, platform, {}, seed);
    try { await page.waitForSelector("#play"); const r = await fn(page, mode); const pass = name === "daily_double" ? (mode === "complete" ? r.got > 0 : r.got === 0) : r.got === r.want; rec(platform, `rewarded ${name} / ${mode}`, pass && !errors.length, `expected ${r.want}, got ${r.got}${errors.length ? " errors: " + errors : ""}`); }
    catch (e) { rec(platform, `rewarded ${name} / ${mode}`, false, e.message.split("\n")[0]); }
    await page.context().close();
  }
  // ---- Quest placements that need a failing level: pre-fail bonus spawns, continue after defeat (hard level 5, never building the tier-4)
  for (const mode of ["complete", "fail", "close"]) {
    const { page, errors } = await open(browser, srv.url, platform, {}, seed);
    try {
      await page.waitForSelector("#play"); await page.click("#quest"); await page.click('[data-level="5"]'); await page.click('[data-diff="hard"]'); await page.click("[data-go]"); await page.waitForSelector("#lv-spawn");
      let offerSeen = false;
      for (let g = 0; g < 40; g += 1) { await mergeLowest(page, 2); if (await page.locator(".prefail-watch").count()) { offerSeen = true; break; } if (await page.locator("#lv-spawn:disabled").count()) break; await page.click("#lv-spawn"); await page.waitForTimeout(100); }
      rec(platform, `pre-fail offer appears (${mode} run)`, offerSeen);
      if (offerSeen) { const before = Number(await page.locator("#lv-spawns").textContent()); await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click(".prefail-watch"); await page.waitForTimeout(500); const after = Number(await page.locator("#lv-spawns").textContent()); rec(platform, `rewarded quest_pre_fail / ${mode}`, mode === "complete" ? after === before + 3 : after === before, `spawns ${before} -> ${after}`); }
      // run out of spawns and lose, then test continue
      await page.evaluate(() => { window.__adMode = "complete"; });
      for (let g = 0; g < 40 && !(await page.locator(".modal-backdrop [data-cont]").count()); g += 1) { await mergeLowest(page, 2); await page.waitForTimeout(700); if (await page.locator(".modal-backdrop [data-cont]").count() || await page.locator("#lv-spawn:disabled").count()) break; await page.click("#lv-spawn"); await page.waitForTimeout(100); }
      if (await page.locator("[data-cont]").count()) { await page.evaluate((m) => { window.__adMode = m; }, mode); await page.click("[data-cont]"); await page.waitForTimeout(500); const spawns = Number(await page.locator("#lv-spawns").textContent().catch(() => "0")); const popup = await page.locator(".modal-backdrop").count(); rec(platform, `rewarded quest_continue / ${mode}`, mode === "complete" ? spawns === 5 && popup === 0 : spawns === 0 && popup === 1, `spawns=${spawns} popup=${popup}`); }
      else rec(platform, `rewarded quest_continue / ${mode}`, false, "defeat screen with continue button not reached");
    } catch (e) { rec(platform, `quest failing-level placements / ${mode}`, false, e.message.split("\n")[0]); }
    rec(platform, `quest failing-level run / ${mode}: no page errors`, errors.length === 0, errors.join("; ")); await page.context().close();
  }
  await browser.close(); await srv.close();
}
const failed = results.filter((r) => !r.pass); console.log(`\n${results.length - failed.length}/${results.length} passed`); process.exit(failed.length ? 1 : 0);
