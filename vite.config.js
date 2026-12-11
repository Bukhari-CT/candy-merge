import { defineConfig } from "vite";

// PLATFORM=playgama builds the Playgama version: Bridge script instead of the CrazyGames SDK,
// plus playgama-bridge-config.json. Any other value (or none) builds the CrazyGames version.
const platform = process.env.PLATFORM === "playgama" ? "playgama" : "crazygames";

const CRAZYGAMES_SDK = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
const PLAYGAMA_BRIDGE = '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>';

// Playgama reads its settings from this file next to index.html.
const playgamaConfig = { advertisement: { rewarded: { preloadOnStart: true } } };

export default defineConfig({
  base: "./",
  define: { __PLATFORM__: JSON.stringify(platform) },
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    {
      name: "platform-html",
      transformIndexHtml(html) {
        return platform === "playgama" ? html.replace(CRAZYGAMES_SDK, PLAYGAMA_BRIDGE) : html;
      },
      generateBundle() {
        if (platform !== "playgama") return;
        this.emitFile({ type: "asset", fileName: "playgama-bridge-config.json", source: JSON.stringify(playgamaConfig, null, 2) });
      },
    },
  ],
});
