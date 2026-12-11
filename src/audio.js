import { sdk } from "./sdk.js";

const FILES = ["click", "drop", "merge", "reward", "levelup", "error", "open", "close", "spawn"];
const base = import.meta.env.BASE_URL;
const cache = new Map();
let settings = { sound: true, music: true };
let music = null;
// Optional track: drop a licensed mp3 into src/music/ to enable the Music setting.
const musicUrl = Object.values(import.meta.glob("./music/*.mp3", { eager: true, query: "?url", import: "default" }))[0];

export const audio = {
  hasMusic: Boolean(musicUrl),
  configure(next) { settings = next; this.syncMusic(); },
  get muted() { return sdk.adPlaying || sdk.platformMuted; },
  play(name, volume = 0.5, rate = 1) {
    if (!settings.sound || this.muted) return;
    try {
      if (!cache.has(name)) cache.set(name, new Audio(`${base}audio/${name}.ogg`));
      const node = cache.get(name).cloneNode();
      node.volume = volume; node.playbackRate = rate;
      node.play().catch(() => {});
    } catch { /* audio is an enhancement only */ }
  },
  syncMusic() {
    try {
      if (!musicUrl) return;
      if (!music) { music = new Audio(musicUrl); music.loop = true; music.volume = 0.25; }
      if (settings.music && !this.muted) music.play().catch(() => {}); else music.pause();
    } catch { /* ignore */ }
  },
};
sdk.onAudioChange(() => audio.syncMusic());
export { FILES };
