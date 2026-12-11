// Playgama Bridge adapter with the same interface as the CrazyGames wrapper in sdk.js.
// Built only into the Playgama build (PLATFORM=playgama). Every call is a safe no-op when the Bridge is absent.
const bridge = () => window.bridge;
let ready = false;
let adPlaying = false;
const listeners = new Set();
let pendingReward = null; // resolver for the rewarded ad currently on screen

const notify = () => listeners.forEach((fn) => fn());

// One Bridge listener for the whole session; it settles whichever rewarded request is pending.
function onRewardedState(state) {
  if (state === "opened") { adPlaying = true; notify(); return; }
  if (!pendingReward) return;
  if (state === "rewarded") settle(true);
  else if (state === "closed" || state === "failed") settle(false);
}
function settle(ok) {
  const done = pendingReward; pendingReward = null;
  adPlaying = false; notify();
  done?.(ok);
}

export const playgamaSdk = {
  get available() { return ready; },
  get adPlaying() { return adPlaying; },
  // Rewarded UI is shown only when the Bridge says rewarded ads are supported.
  get adsAvailable() { return ready && Boolean(bridge()?.advertisement?.isRewardedSupported); },
  get adblocked() { return false; },
  onAudioChange(fn) { listeners.add(fn); },
  // Initial state comes from isAudioEnabled; later changes arrive through AUDIO_STATE_CHANGED.
  get platformMuted() { try { return bridge()?.platform?.isAudioEnabled === false; } catch { return false; } },
  async init() {
    const b = bridge();
    if (!b) return;
    try {
      await b.initialize();
      ready = true;
      b.advertisement?.on?.(b.EVENT_NAME.REWARDED_STATE_CHANGED, onRewardedState);
      b.platform?.on?.(b.EVENT_NAME.AUDIO_STATE_CHANGED, notify);
    } catch { ready = false; }
  },
  loadingStart() { /* Bridge loading progress is reported in loadingStop */ },
  loadingStop() {
    try {
      if (!ready) return;
      bridge().setGameLoadingProgress(100);
      bridge().platform.sendMessage("game_ready");
    } catch { /* ignore */ }
  },
  // The Bridge has no gameplay start/stop calls; pausing is handled through PAUSE_STATE_CHANGED if the game adds it.
  gameplayStart() {},
  gameplayStop() {},
  // Resolves true only when the Bridge reports the reward ("rewarded"). Never rewards on error or close.
  rewardedAd() {
    return new Promise((resolve) => {
      if (!playgamaSdk.adsAvailable || pendingReward || adPlaying) return resolve(false);
      pendingReward = resolve;
      try {
        bridge().advertisement.showRewarded();
      } catch { settle(false); }
    });
  },
  // No interstitial ads in this build: the game's natural-break ad is simply skipped.
  midgameAd() { return Promise.resolve(false); },
  async getData(key) {
    if (!ready) return null;
    try { const [value] = await bridge().storage.get([key]); return value ?? null; } catch { return null; }
  },
  setData(key, value) {
    if (!ready) return;
    try { bridge().storage.set([key], [value]).catch(() => {}); } catch { /* ignore */ }
  },
};
