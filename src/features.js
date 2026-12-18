// Central switches for the retention and diagnostics features added in this update.
export const FEATURES = Object.freeze({
  diagnostics: true,
  questHudRefresh: true,
  sharedInterstitialLimiter: true,
  questHint: true,
  questPreFailOffer: true,
  interstitialSessionDelayMs: 90_000,
  interstitialCooldownMs: 180_000,
  interstitialAfterRewardedMs: 90_000, // after a completed rewarded ad the next interstitial waits at least this long
  questDoubleReward: true, // "Double coins (ad)" on the Quest win screen. ON in production (revert this one line to switch it off)
  clearedLevelsForInterstitial: 2,
  questHintDurationMs: 5_000,
  questPreFailSpawnsLeft: 2,
  questPreFailBonusSpawns: 3,
  diagnosticsMaxEvents: 500,
  sourPatch: import.meta.env?.MODE === "staging",
  // Tutorial step 4 (first sour patch after the welcome guide). Needs sourPatch too; off in production.
  tutorialStep4: import.meta.env?.MODE === "staging",
  tutorialStep4CoinReward: 50,
  tutorialStep4TimeoutMs: 90_000,
  // Phase 4: Quest boss levels need player taps. Needs no other flag; off in production like the others.
  bossInput: import.meta.env?.MODE === "staging",
  bossDefenderShare: 0.6,   // defenders can deal at most this share of boss HP in total
  bossTapsToWin: 13,        // taps needed once defenders have dealt their full share (tap damage = remaining HP / this)
  bossHpScale: 10,          // same scale as the Factory monster: 10 x sum of candy power (here the level goal's tiers)
  bossHpFactor: [1, 1.15, 1.3, 1.45, 2],            // per chapter
  bossTitles: [null, null, null, null, "Sour King"], // config-only title override per chapter
  sourPatchMinOpenCells: 2,
  sourPatchCoinRewardMultiplier: 0.5,
  sourPatchChapters: [
    { chapter: 0, fromLevel: 2, toLevel: 5, patches: [1, 1], hp: [2, 2], spreadEvery: 0 },
    { chapter: 1, fromLevel: 1, toLevel: 5, patches: [1, 2], hp: [2, 2], spreadEvery: 0 },
    { chapter: 2, fromLevel: 1, toLevel: 5, patches: [2, 2], hp: [2, 3], spreadEvery: 0 },
    { chapter: 3, fromLevel: 1, toLevel: 5, patches: [2, 2], hp: [2, 3], spreadEvery: 7 },
    { chapter: 4, fromLevel: 1, toLevel: 5, patches: [2, 2], hp: [2, 3], spreadEvery: 7 },
  ],
});
