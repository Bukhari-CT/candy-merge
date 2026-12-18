import { defineConfig } from "vite";

// PLATFORM=playgama builds the Playgama version: Bridge script instead of the CrazyGames SDK,
// plus playgama-bridge-config.json. Any other value (or none) builds the CrazyGames version.
const platform = ["playgama", "gamemonetize"].includes(process.env.PLATFORM) ? process.env.PLATFORM : "crazygames";
// PLATFORM=gamemonetize: no CrazyGames SDK tag; the GameMonetize SDK is injected at runtime by src/sdk-gamemonetize.js. Set GAMEMONETIZE_GAME_ID to your dashboard game id.

const CRAZYGAMES_SDK = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
const PLAYGAMA_BRIDGE = '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>';

// Playgama reads its settings from this file next to index.html.
const playgamaConfig = { advertisement: { rewarded: { preloadOnStart: true } } };

export default defineConfig({
  base: "./",
  define: { __PLATFORM__: JSON.stringify(platform), __GAMEMONETIZE_GAME_ID__: JSON.stringify(process.env.GAMEMONETIZE_GAME_ID || "REPLACE_WITH_GAMEMONETIZE_GAME_ID") },
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    {
      name: "platform-html",
      transformIndexHtml(html) {
        if (platform === "playgama") return html.replace(CRAZYGAMES_SDK, PLAYGAMA_BRIDGE);
        return platform === "gamemonetize" ? html.replace(CRAZYGAMES_SDK, "") : html;
      },
      generateBundle() {
        if (platform !== "playgama") return;
        this.emitFile({ type: "asset", fileName: "playgama-bridge-config.json", source: JSON.stringify(playgamaConfig, null, 2) });
      },
    },
  ],
});
