// Playgama Bridge adapter with the same interface as the CrazyGames wrapper in sdk.js.
// Built only into the Playgama build (PLATFORM=playgama). Every call is a safe no-op when the Bridge is absent.
const bridge = () => window.bridge;
let ready = false;
let playing = false; let startedOnce = false; // forward only real gameplay transitions
let adPlaying = false;
const listeners = new Set();
let pendingReward = null; // resolver for the rewarded ad currently on screen
let pendingInterstitial = null; // resolver for the interstitial currently on screen

const notify = () => listeners.forEach((fn) => fn());

// One Bridge listener for the whole session; it settles whichever rewarded request is pending.
function onRewardedState(state) {
  if (state === "opened") { adPlaying = true; notify(); return; }
  if (!pendingReward) return;
  if (state === "rewarded") settle(true);
  else if (state === "closed" || state === "failed") settle(false);
}
// Interstitials use the same pattern: "closed" means it was shown and finished; "failed" means it did not play.
function onInterstitialState(state) {
  if (state === "opened") { adPlaying = true; notify(); return; }
  if (!pendingInterstitial) return;
  if (state === "closed" || state === "failed") {
    const done = pendingInterstitial; pendingInterstitial = null;
    adPlaying = false; notify();
    done(state === "closed");
  }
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
  get context() {
    const b = bridge();
    return { deviceType: b?.device?.type || "unknown", platform: b?.platform?.id || "unknown" };
  },
  bridgeMessage(message, parameters) { try { if (ready) bridge().platform.sendMessage(message, parameters); } catch { /* ignore */ } },
  async init() {
    const b = bridge();
    if (!b) return;
    try {
      await b.initialize();
      ready = true;
      b.advertisement?.on?.(b.EVENT_NAME.REWARDED_STATE_CHANGED, onRewardedState);
      b.advertisement?.on?.(b.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, onInterstitialState);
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
  // Bridge v2 reports gameplay through level messages: level_started on the first start, then paused/resumed around popups.
  gameplayStart() {
    try {
      if (!ready || playing) return;
      playing = true;
      bridge().platform.sendMessage(startedOnce ? "level_resumed" : "level_started");
      startedOnce = true;
    } catch { /* ignore */ }
  },
  gameplayStop() {
    try {
      if (!ready || !playing) return;
      playing = false;
      bridge().platform.sendMessage("level_paused");
    } catch { /* ignore */ }
  },
  // Resolves true only when the Bridge reports the reward ("rewarded"). Never rewards on error or close.
  rewardedAd() {
    return new Promise((resolve) => {
      if (!playgamaSdk.adsAvailable) return resolve(false);
      // A request that never reported an outcome must not block the next one: settle it as not rewarded.
      if (pendingReward) settle(false);
      pendingReward = resolve;
      try {
        bridge().advertisement.showRewarded();
      } catch { settle(false); }
    });
  },
  // Natural-break interstitial, called after a Sour Monster event. The Bridge enforces its own minimum delay.
  midgameAd() {
    return new Promise((resolve) => {
      const b = bridge();
      if (!ready || !b?.advertisement?.isInterstitialSupported) return resolve(false);
      if (pendingInterstitial) return resolve(false);
      pendingInterstitial = resolve;
      try { b.advertisement.showInterstitial(); } catch { pendingInterstitial = null; resolve(false); }
    });
  },
  async getData(key) {
    if (!ready) return null;
    try { const [value] = await bridge().storage.get([key]); return value ?? null; } catch { return null; }
  },
  setData(key, value) {
    if (!ready) return;
    try { bridge().storage.set([key], [value]).catch(() => {}); } catch { /* ignore */ }
  },
};
