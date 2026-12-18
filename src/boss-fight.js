// Quest boss fight rules (Phase 4). No DOM and no persistence: the fight lives only in memory
// and `run.bossPending` lives on state.levelRun, which is never saved.
import { FEATURES } from "./features.js";
import { track } from "./telemetry.js";
import { bestSquad, powerOf } from "./event.js";
import { state } from "./state.js";
import { bossBlocksAds, setBossAdBlock } from "./boss-ads.js";

export const bossEnabled = (features = FEATURES) => Boolean(features.bossInput);
export const isBossLevel = (run) => Boolean(run?.def?.boss);

/* ---------- ad guard: no interstitial while the boss is pending or being fought ---------- */
export { bossBlocksAds };

// One place that decides what a Quest level check means. With the flag off or on a normal level it is the old logic.
// While a boss is pending the board is frozen: the level can neither be lost nor won again.
export function levelOutcome({ boss, flag, pending, goalMet, noSpawns, hasPair }) {
  if (pending) return "wait";
  if (goalMet) return boss && flag ? "bossPending" : "win";
  if (noSpawns && !hasPair) return "lose";
  return "none";
}

/* ---------- numbers ---------- */
const unitsOf = (level) => 2 ** (level - 1);
export const bossHpFor = (chapter, goal, features = FEATURES) =>
  Math.round(features.bossHpScale * goal.filter((g) => g.level).reduce((s, g) => s + g.qty * unitsOf(g.level), 0) * (features.bossHpFactor[chapter] ?? 1));
export const bossTitle = (chapter, features = FEATURES) => features.bossTitles[chapter] || null;

// Weak tier: one of the board's tiers 2+ (same rule as the Factory monster), picked by level number so a level always has the same one.
export function weakTierFor(n, board) {
  const tiers = [...new Set(board.filter((l) => l >= 2))].sort((a, b) => a - b);
  return tiers.length ? tiers[n % tiers.length] : 0;
}

// Builds a fight from the frozen level board (state.board). Defenders are not consumed.
export function createBoss(run, features = FEATURES) {
  const chapter = run.def.chapter;
  const maxHp = bossHpFor(chapter, run.def.goal, features);
  const weak = weakTierFor(run.n, state.board);
  const monster = { weak };
  const defenders = bestSquad(monster).map((index) => { const level = state.board[index]; const power = powerOf(level, monster, false); return { index, level, mult: weak === level ? 2 : 1, dps: 0.5 * power, dealt: 0 }; });
  const cap = maxHp * features.bossDefenderShare;
  return { n: run.n, chapter, maxHp, cap, weak, defenders, tapDmg: (maxHp - cap) / features.bossTapsToWin, defDealt: 0, tapDealt: 0, taps: 0, time: 0, done: false, won: false };
}
// The fight belongs to the current level run: retreating and facing the boss again keeps damage dealt and taps.
export const bossFightFor = (run, features = FEATURES) => (run.bossFight ??= createBoss(run, features));
export const bossHpLeft = (b) => Math.max(0, b.maxHp - b.defDealt - b.tapDealt);
// What the setup card shows: one row per defender with its real damage per second (weakness x2 included).
export const defenderRows = (b) => b.defenders.map((d) => ({ level: d.level, mult: d.mult, dps: Math.round(d.dps * 10) / 10 }));

// Defenders have dealt everything they can: only taps can finish the boss now.
export const bossCueOn = (b) => !b.done && b.defDealt >= b.cap - 1e-6;
// How much of the tap-only damage (the part defenders can never deal) has been done, 0..1.
export const bossTapProgress = (b) => (b.won ? 1 : Math.min(1, b.tapDealt / (b.maxHp - b.cap)));
function finish(b) { if (bossHpLeft(b) <= 1e-6) { b.done = true; b.won = true; } }
export function stepBoss(b, dt) {
  if (b.done) return;
  b.time += dt;
  const total = b.defenders.reduce((s, d) => s + d.dps, 0) * dt;
  const dealt = Math.min(total, Math.max(0, b.cap - b.defDealt)); // defenders stop at the cap
  if (dealt > 0) for (const d of b.defenders) d.dealt += (d.dps * dt / total) * dealt;
  b.defDealt += dealt; finish(b);
}
export function tapBoss(b) { if (b.done) return; b.taps += 1; b.tapDealt += b.tapDmg; finish(b); }

/* ---------- lifecycle (diagnostics) ---------- */
export function enterBossPending(run) { run.bossPending = true; setBossAdBlock(true); }
export function resetBoss() { setBossAdBlock(false); }
const stats = (b) => ({ seconds: Math.round(b.time), taps: b.taps, defenderDamage: Math.round(b.defDealt), weakMatch: b.defenders.some((d) => d.mult === 2) });
export function trackBossResume(b) { track("boss_resume", { level: b.n, taps: b.taps, defenderDamage: Math.round(b.defDealt) }); }
export function trackBossStart(b) { track("boss_start", { level: b.n, chapter: b.chapter, hp: b.maxHp, tapDmg: Math.round(b.tapDmg * 10) / 10, share: FEATURES.bossDefenderShare, weak: b.weak, defenders: defenderRows(b) }); }
export function retreatBoss(run, b) { track("boss_tap_count", { level: b.n, taps: b.taps }); track("boss_retreat", { level: b.n, ...stats(b) }); } // run stays pending, ads stay blocked
export function winBoss(run, b) { track("boss_tap_count", { level: b.n, taps: b.taps }); track("boss_end", { level: b.n, result: "won", ...stats(b) }); run.bossPending = false; setBossAdBlock(false); }
