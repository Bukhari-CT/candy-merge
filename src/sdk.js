// Thin CrazyGames SDK v3 adapter. Every call is a safe no-op when the SDK is absent.
// The build picks one adapter: __PLATFORM__ is set by vite.config.js ("crazygames" by default, "playgama" for the Playgama build).
import { playgamaSdk } from "./sdk-playgama.js";
import { gamemonetizeSdk } from "./sdk-gamemonetize.js";
import { FEATURES } from "./features.js";
import { track } from "./telemetry.js";
import { step4Active } from "./tutorial-patch.js";
import { bossBlocksAds } from "./boss-ads.js";
import { interstitialEligible } from "./ad-limiter.js";
const sdkRoot = () => window.CrazyGames?.SDK;
let ready = false;
const listeners = new Set();
let adPlaying = false;
let lastMid = 0; let adsOff = false; let adblock = false;
let playing = false; // only forward real transitions; the SDK throttles repeat calls

const crazygamesSdk = {
  get available() { return ready; },
  get adPlaying() { return adPlaying; },
  // Rewarded UI is shown only when ads can really run (hidden on Basic Launch / adsDisabled).
  get adsAvailable() { return ready && !adsOff && !adblock; },
  get adblocked() { return ready && adblock; },
  onAudioChange(fn) { listeners.add(fn); },
  get platformMuted() { try { return Boolean(sdkRoot()?.game?.settings?.muteAudio); } catch { return false; } },
  get context() { return { platform: "crazygames" }; },
  async init() {
    try {
      if (!sdkRoot()) return;
      await sdkRoot().init();
      ready = sdkRoot().environment !== "disabled";
      try { adblock = ready && Boolean(await sdkRoot().ad.hasAdblock()); } catch { adblock = false; }
      sdkRoot().game.addSettingsChangeListener?.(() => listeners.forEach((fn) => fn()));
    } catch { ready = false; }
  },
  loadingStart() { try { if (ready) sdkRoot().game.loadingStart(); } catch { /* ignore */ } },
  loadingStop() { try { if (ready) sdkRoot().game.loadingStop(); } catch { /* ignore */ } },
  gameplayStart() { try { if (ready && !playing) { playing = true; sdkRoot().game.gameplayStart(); } } catch { /* ignore */ } },
  gameplayStop() { try { if (ready && playing) { playing = false; sdkRoot().game.gameplayStop(); } } catch { /* ignore */ } },
  // Resolves true only when the player actually finished a rewarded ad. Never rewards on error.
  rewardedAd() {
    return new Promise((resolve) => {
      if (!ready || adsOff || adblock) return resolve(false);
      const finish = (ok, code) => { adPlaying = false; if (code === "adsDisabled") adsOff = true; listeners.forEach((fn) => fn()); resolve(ok); };
      try {
        sdkRoot().ad.requestAd("rewarded", {
          adStarted: () => { adPlaying = true; listeners.forEach((fn) => fn()); },
          adFinished: () => finish(true),
          adError: (error) => finish(false, error?.code),
        });
      } catch { finish(false); }
    });
  },
  // Natural-break ad (never on menu/shop/settings buttons). Local cooldown avoids SDK cooldown errors.
  midgameAd() {
    return new Promise((resolve) => {
      if (!ready || adsOff || adblock || Date.now() - lastMid < 4 * 60e3) return resolve(false);
      lastMid = Date.now();
      const finish = (ok, code) => { adPlaying = false; if (code === "adsDisabled") adsOff = true; listeners.forEach((fn) => fn()); resolve(ok); };
      try {
        sdkRoot().ad.requestAd("midgame", { adStarted: () => { adPlaying = true; listeners.forEach((fn) => fn()); }, adFinished: () => finish(true), adError: (error) => finish(false, error?.code) });
      } catch { finish(false); }
    });
  },
  async getData(key) { try { return ready ? await sdkRoot().data.getItem(key) : null; } catch { return null; } },
  setData(key, value) { try { if (ready) sdkRoot().data.setItem(key, value); } catch { /* ignore */ } },
};

const selectedSdk = __PLATFORM__ === "playgama" ? playgamaSdk : __PLATFORM__ === "gamemonetize" ? gamemonetizeSdk : crazygamesSdk;
// Interstitials can be available without rewarded ads (GameMonetize has no rewarded ads).
const interstitialsOn = () => selectedSdk.interstitialsAvailable ?? selectedSdk.adsAvailable;
const sessionStartedAt = Date.now();
let lastSharedMid = -Infinity;
let lastRewardedDone = -Infinity;
export const sdk = {
  get available() { return selectedSdk.available; }, get adsAvailable() { return selectedSdk.adsAvailable; },
  get adblocked() { return selectedSdk.adblocked; }, get adPlaying() { return selectedSdk.adPlaying; },
  get platformMuted() { return selectedSdk.platformMuted; },
  onAudioChange: (...args) => selectedSdk.onAudioChange(...args), init: (...args) => selectedSdk.init(...args),
  loadingStart: (...args) => selectedSdk.loadingStart(...args), loadingStop: (...args) => selectedSdk.loadingStop(...args),
  gameplayStart: (...args) => selectedSdk.gameplayStart(...args), gameplayStop: (...args) => selectedSdk.gameplayStop(...args),
  getData: (...args) => selectedSdk.getData(...args), setData: (...args) => selectedSdk.setData(...args),
  async rewardedAd(...args) { const ok = await selectedSdk.rewardedAd(...args); if (ok === true) lastRewardedDone = Date.now(); return ok; },
  async midgameAd() {
    if (step4Active()) { track("ad_opportunity", { placement: "interstitial", shown: false, reason: "tutorial_step_4" }); return false; } // never over the guide
    if (bossBlocksAds()) { track("ad_opportunity", { placement: "interstitial", shown: false, reason: "boss_fight" }); return false; } // never over a boss fight
    const now = Date.now();
    const eligible = interstitialEligible({ now, sessionStartedAt, lastInterstitialAt: lastSharedMid, lastRewardedDoneAt: lastRewardedDone }, FEATURES);
    track("ad_opportunity", { placement: "interstitial", shown: Boolean(eligible && interstitialsOn()) });
    if (!eligible || !interstitialsOn()) return false;
    if (FEATURES.sharedInterstitialLimiter) lastSharedMid = now;
    return selectedSdk.midgameAd();
  },
  bridgeMessage(message, parameters) {
    // Only documented Bridge lifecycle messages are forwarded; diagnostics remain local.
    if (__PLATFORM__ !== "playgama") return;
    try { selectedSdk.bridgeMessage?.(message, parameters); } catch { /* Bridge may be unavailable */ }
  },
  get context() { return selectedSdk.context; },
};
