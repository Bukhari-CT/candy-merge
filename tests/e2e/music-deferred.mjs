// The music track is not requested before the first input; after it, music plays, and the Music toggle pauses and resumes it.
import { launch, blockPlatformSdk, sdkMock, check } from "./helpers.mjs";
export default async function run({ url }) {
  const fails = []; const browser = await launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 907, height: 510 } }); await blockPlatformSdk(ctx); await ctx.addInitScript(sdkMock);
    await ctx.addInitScript(() => { window.__media = []; const P = HTMLMediaElement.prototype; const play = P.play, pause = P.pause; P.play = function (...a) { window.__media.push(["play", this.src.includes("track")]); return play.apply(this, a); }; P.pause = function (...a) { window.__media.push(["pause", this.src.includes("track")]); return pause.apply(this, a); }; });
    const page = await ctx.newPage(); page.setDefaultTimeout(8000); let trackReq = 0; page.on("request", (r) => { if (/track-.*\.mp3/.test(r.url())) trackReq += 1; });
    await page.goto(url); await page.waitForSelector("#spawn"); await page.waitForTimeout(1500);
    check(fails, trackReq === 0, `music requested before any input (${trackReq} requests)`);
    await page.click("#spawn"); await page.waitForTimeout(800);
    check(fails, trackReq >= 1, "music not requested after the first input");
    const musicEvents = () => page.evaluate(() => window.__media.filter((e) => e[1]).map((e) => e[0]));
    check(fails, (await musicEvents()).includes("play"), "music did not start after the first input");
    await page.click("#settings"); await page.waitForSelector('[data-toggle="music"]');
    const n0 = (await musicEvents()).length; await page.click('[data-toggle="music"]'); await page.waitForTimeout(300); const off = await musicEvents();
    check(fails, off.length > n0 && off.at(-1) === "pause", "Music toggle off did not pause the track");
    await page.click('[data-toggle="music"]'); await page.waitForTimeout(300); const on = await musicEvents(); check(fails, on.at(-1) === "play", "Music toggle on did not resume the track");
  } finally { await browser.close(); }
  return { fails };
}
