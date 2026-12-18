import test from "node:test";
globalThis.__PLATFORM__ = "crazygames";
import assert from "node:assert/strict";
const { questDoubleOffer } = await import("../src/quest-double.js");
const { interstitialEligible } = await import("../src/ad-limiter.js");
const { rewardsFor } = await import("../src/levels.js");
const { FEATURES } = await import("../src/features.js");

test("a completed ad pays exactly the coins the level paid, once", () => {
  const paid = rewardsFor(5, 3, 0, "normal").coins;
  const offer = questDoubleOffer(paid, { flag: true, win: true });
  assert.equal(offer.visible, true); assert.equal(offer.amount, paid);
  assert.equal(offer.settle(true), paid);
  assert.equal(offer.visible, false); assert.equal(offer.settle(true), 0); // one offer per clear
});

test("a failed or closed ad pays nothing and the offer stays available for a retry", () => {
  const offer = questDoubleOffer(300, { flag: true, win: true });
  assert.equal(offer.settle(false), 0); assert.equal(offer.settle(undefined), 0); assert.equal(offer.settle("yes"), 0);
  assert.equal(offer.visible, true);
  assert.equal(offer.settle(true), 300);
});

test("repeat clears double the already-reduced coins, and nothing when no coins were paid", () => {
  const first = rewardsFor(5, 2, 0, "normal"); const repeat = rewardsFor(5, 2, 2, "normal"); // same stars again: reduced reward, no gems
  assert.ok(repeat.coins < first.coins && repeat.gems === 0);
  assert.equal(questDoubleOffer(repeat.coins, { flag: true, win: true }).settle(true), repeat.coins);
  assert.equal(questDoubleOffer(0, { flag: true, win: true }).visible, false);
});

test("flag off or a loss shows no offer; production flag is off", () => {
  assert.equal(questDoubleOffer(300, { flag: false, win: true }).visible, false);
  assert.equal(questDoubleOffer(300, { flag: true, win: false }).visible, false);
  assert.equal(questDoubleOffer(300, { flag: false, win: true }).settle(true), 0);
  assert.equal(FEATURES.questDoubleReward, false);
});

test("stars, gems and reward formulas are unchanged by the offer", () => {
  const before = JSON.stringify(rewardsFor(12, 3, 1, "hard"));
  questDoubleOffer(rewardsFor(12, 3, 1, "hard").coins, { flag: true, win: true }).settle(true);
  assert.equal(JSON.stringify(rewardsFor(12, 3, 1, "hard")), before);
});

test("interstitial timeline: never before 90 s, never within 180 s of the last one, never within 90 s of a completed rewarded ad", () => {
  const f = { ...FEATURES, sharedInterstitialLimiter: true };
  const base = { sessionStartedAt: 0, lastInterstitialAt: -Infinity, lastRewardedDoneAt: -Infinity };
  assert.equal(interstitialEligible({ ...base, now: 89_999 }, f), false);
  assert.equal(interstitialEligible({ ...base, now: 90_000 }, f), true);
  const afterOne = { ...base, lastInterstitialAt: 100_000 };
  assert.equal(interstitialEligible({ ...afterOne, now: 279_999 }, f), false);
  assert.equal(interstitialEligible({ ...afterOne, now: 280_000 }, f), true);
  const afterRewarded = { ...base, lastRewardedDoneAt: 200_000 };
  assert.equal(interstitialEligible({ ...afterRewarded, now: 289_999 }, f), false); // right after a completed rewarded ad
  assert.equal(interstitialEligible({ ...afterRewarded, now: 290_000 }, f), true);
  // full 20-minute simulation: a rewarded ad every 5 minutes, an interstitial attempt every 10 s
  let last = -Infinity; let lastRew = -Infinity; const shown = [];
  for (let now = 0; now <= 20 * 60_000; now += 10_000) {
    if (now > 0 && now % 300_000 === 0) lastRew = now;
    if (interstitialEligible({ now, sessionStartedAt: 0, lastInterstitialAt: last, lastRewardedDoneAt: lastRew }, f)) { shown.push({ now, sinceRewarded: now - lastRew }); last = now; }
  }
  assert.ok(shown.length > 0 && shown[0].now >= 90_000);
  for (let i = 1; i < shown.length; i += 1) assert.ok(shown[i].now - shown[i - 1].now >= 180_000);
  for (const s of shown) assert.ok(s.sinceRewarded >= 90_000);
});
