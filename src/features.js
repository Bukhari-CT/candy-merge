// Central switches for the retention and diagnostics features added in this update.
export const FEATURES = Object.freeze({
  diagnostics: true,
  questHudRefresh: true,
  sharedInterstitialLimiter: true,
  questHint: true,
  questPreFailOffer: true,
  interstitialSessionDelayMs: 90_000,
  interstitialCooldownMs: 180_000,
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
