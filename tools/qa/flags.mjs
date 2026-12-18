// Prints the effective feature flags for each build mode, read through vite so import.meta.env.MODE is substituted exactly as in a real build.
import { createServer } from "vite";
const FLAGS = ["sourPatch", "tutorialStep4", "bossInput", "questDoubleReward", "diagnostics", "questHudRefresh", "sharedInterstitialLimiter", "questHint", "questPreFailOffer"];
for (const mode of ["production", "staging"]) {
  const server = await createServer({ mode, logLevel: "silent", server: { middlewareMode: true }, appType: "custom" });
  const { FEATURES } = await server.ssrLoadModule("/src/features.js");
  console.log(`${mode.padEnd(11)} ${FLAGS.map((f) => `${f}=${FEATURES[f]}`).join("  ")}`);
  await server.close();
}
