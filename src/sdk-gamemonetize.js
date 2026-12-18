// GameMonetize adapter (same interface as the CrazyGames and Playgama adapters). Built only into the GameMonetize build (PLATFORM=gamemonetize).
// The GameMonetize SDK has interstitial ads only (sdk.showBanner) and no rewarded ads, so every rewarded button is hidden in this build:
// adsAvailable is false while available is true, which sets body.no-ads. Progress is saved in localStorage only.
// Game id: set GAMEMONETIZE_GAME_ID when building (shown in your GameMonetize dashboard).
const SDK_URL = "https://api.gamemonetize.com/sdk.js";
const listeners = new Set(); const notify = () => listeners.forEach((fn) => fn());
let ready = false; let adPlaying = false; let pending = null; let pendingTimer = null;

const settle = (ok) => { clearTimeout(pendingTimer); const done = pending; pending = null; done?.(ok); };
// The SDK reports every ad through these events: pause and mute the game while an ad shows, resume afterwards.
function onEvent(event) {
  switch (event?.name) {
    case "SDK_READY": ready = true; break;
    case "SDK_GAME_PAUSE": adPlaying = true; notify(); break;
    case "SDK_GAME_START": adPlaying = false; notify(); settle(true); break;
    case "SDK_ERROR": adPlaying = false; notify(); settle(false); break;
    default: break;
  }
}

export const gamemonetizeSdk = {
  get available() { return true; }, // keeps the platform-ads-off UI state (rewarded buttons hidden)
  get adPlaying() { return adPlaying; },
  get adsAvailable() { return false; }, // rewarded ads: not offered by GameMonetize
  get interstitialsAvailable() { return ready; },
  get adblocked() { return false; },
  get platformMuted() { return false; },
  get context() { return { platform: "gamemonetize" }; },
  onAudioChange(fn) { listeners.add(fn); },
  init() {
    return new Promise((resolveInit) => {
      const resolve = () => { notify(); resolveInit(); }; // notify: the UI then applies the no-ads state (hides rewarded buttons)
      try {
        if (typeof document === "undefined") return resolve();
        window.SDK_OPTIONS = { gameId: __GAMEMONETIZE_GAME_ID__, onEvent };
        if (document.getElementById("gamemonetize-sdk")) return resolve();
        const script = document.createElement("script"); script.id = "gamemonetize-sdk"; script.src = SDK_URL; script.async = true;
        script.onerror = () => resolve(); script.onload = () => setTimeout(resolve, 0);
        document.head.appendChild(script);
        setTimeout(resolve, 2500); // never hold the game back waiting for the ad script
      } catch { resolve(); }
    });
  },
  loadingStart() {}, loadingStop() {}, gameplayStart() {}, gameplayStop() {},
  rewardedAd() { return Promise.resolve(false); },
  // Natural-break interstitial. Resolves true once the SDK reports the game may resume after an ad that was shown.
  midgameAd() {
    return new Promise((resolve) => {
      const api = window.sdk;
      if (!ready || pending || typeof api?.showBanner !== "function") return resolve(false);
      pending = resolve; pendingTimer = setTimeout(() => settle(false), 60_000); // safety net if the SDK never answers
      try { api.showBanner(); } catch { settle(false); }
    });
  },
  async getData() { return null; }, setData() {},
};
