// npm run test:e2e : builds the game (staging = flags on, production = flags off), serves it, runs every e2e test in a headless Chrome.
import { serveBuild } from "./helpers.mjs";
const tests = [["quest-hud", "staging"], ["quest-hud", "production"], ["quest-win", "staging"], ["quest-win", "production"], ["storage-blocked", "production"], ["quest-continue", "staging"], ["music-deferred", "production"]];
const servers = {}; let failed = 0;
try {
  for (const [name, mode] of tests) {
    servers[mode] ??= await serveBuild(mode);
    const { default: run } = await import(`./${name}.mjs`);
    let res; try { res = await run({ url: servers[mode].url, mode }); } catch (e) { res = { fails: [`crashed: ${e.message}`] }; }
    const ok = !res.fails.length; if (!ok) failed += 1;
    console.log(`${ok ? "PASS" : "FAIL"} ${name} [${mode}]${ok ? "" : "\n  - " + res.fails.join("\n  - ")}`);
  }
} finally { await Promise.all(Object.values(servers).map((s) => s.close())); }
process.exit(failed ? 1 : 0);
