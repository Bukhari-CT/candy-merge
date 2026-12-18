// Report-only: simulates players who make 8, 12 or 20 taps per boss fight on all five chapter bosses.
// A player taps every TAP_EVERY seconds until the taps are used, then stops. Nothing here changes any config.
// Run: node tools/report-boss-fight.js
globalThis.__PLATFORM__ = "crazygames";
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { createBoss, stepBoss, tapBoss, bossHpLeft } = await import("../src/boss-fight.js");
const { state } = await import("../src/state.js");
const { levelDef } = await import("../src/levels.js");
const { FEATURES } = await import("../src/features.js");
const features = { ...FEATURES, bossInput: true };
const TAP_EVERY = 0.8; const LIMIT = 300;
const pad = (v, n) => String(v).padEnd(n);
console.log(`share=${features.bossDefenderShare} tapsToWin=${features.bossTapsToWin} hpScale=${features.bossHpScale} factors=${features.bossHpFactor.join("/")} tap every ${TAP_EVERY}s, no shield upgrade`);
console.log(pad("level", 6) + pad("hp", 6) + pad("tapDmg", 8) + pad("tapsNeeded", 11) + pad("defOnlyShareAt", 15) + "| 8 taps | 12 taps | 20 taps");
for (const n of [6, 12, 18, 24, 30]) {
  const def = levelDef(n); const board = Array(30).fill(0); def.goal.forEach((g, i) => { board[i * 2] = g.level; });
  state.board = board; state.upgrades.shield = 0;
  const probe = createBoss({ n, def }, features);
  let t = 0; while (probe.defDealt < probe.cap - 1e-9 && t < LIMIT) { stepBoss(probe, 0.1); t += 0.1; }
  const cols = [8, 12, 20].map((taps) => {
    const b = createBoss({ n, def }, features); let done = 0, next = TAP_EVERY, time = 0;
    while (!b.done && time < LIMIT) { stepBoss(b, 0.1); time += 0.1; if (done < taps && time >= next) { tapBoss(b); done += 1; next += TAP_EVERY; } }
    return b.won ? `WIN ${time.toFixed(1)}s` : `no win (${Math.round((1 - bossHpLeft(b) / b.maxHp) * 100)}% dealt)`;
  });
  console.log(pad(n, 6) + pad(probe.maxHp, 6) + pad(probe.tapDmg.toFixed(1), 8) + pad(features.bossTapsToWin, 11) + pad(`${t.toFixed(1)}s`, 15) + "| " + cols.join(" | "));
}
