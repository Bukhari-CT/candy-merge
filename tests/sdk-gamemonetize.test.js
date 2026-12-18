import test from "node:test"; import assert from "node:assert/strict";
globalThis.__PLATFORM__ = "gamemonetize"; globalThis.__GAMEMONETIZE_GAME_ID__ = "test-id";
const events = []; globalThis.window = { sdk: { showBanner() { events.push("showBanner"); } } };
globalThis.document = { getElementById: () => ({}), head: { appendChild() {} }, createElement: () => ({}) }; // script already "present"
const { gamemonetizeSdk: sdk } = await import("../src/sdk-gamemonetize.js");
await sdk.init(); const onEvent = window.SDK_OPTIONS.onEvent;

test("no rewarded ads are offered and a rewarded request never pays", async () => {
  assert.equal(sdk.adsAvailable, false); assert.equal(sdk.available, true); assert.equal(await sdk.rewardedAd(), false);
});
test("interstitial is blocked until SDK_READY", async () => { assert.equal(await sdk.midgameAd(), false); assert.equal(events.length, 0); });
test("interstitial: pause event mutes, start event resumes and resolves true", async () => {
  onEvent({ name: "SDK_READY" }); let paused = 0; sdk.onAudioChange(() => { paused += 1; });
  const p = sdk.midgameAd(); assert.equal(events.at(-1), "showBanner");
  onEvent({ name: "SDK_GAME_PAUSE" }); assert.equal(sdk.adPlaying, true);
  onEvent({ name: "SDK_GAME_START" }); assert.equal(sdk.adPlaying, false); assert.equal(await p, true); assert.ok(paused >= 2);
});
test("SDK_ERROR resolves false and unmutes; a second request while one is open is refused", async () => {
  const p = sdk.midgameAd(); assert.equal(await sdk.midgameAd(), false); onEvent({ name: "SDK_ERROR" }); assert.equal(await p, false); assert.equal(sdk.adPlaying, false);
});
