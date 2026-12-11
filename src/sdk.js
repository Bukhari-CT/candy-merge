// Thin CrazyGames SDK v3 adapter. Every call is a safe no-op when the SDK is absent.
// The build picks one adapter: __PLATFORM__ is set by vite.config.js ("crazygames" by default, "playgama" for the Playgama build).
import { playgamaSdk } from "./sdk-playgama.js";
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

export const sdk = __PLATFORM__ === "playgama" ? playgamaSdk : crazygamesSdk;
