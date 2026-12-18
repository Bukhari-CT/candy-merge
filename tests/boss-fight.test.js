import test from "node:test";
import assert from "node:assert/strict";
globalThis.__PLATFORM__ = "crazygames";
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { search: "?debug=1" };
const B = await import("../src/boss-fight.js");
const S = await import("../src/state.js");
const { FEATURES } = await import("../src/features.js");
const { levelDef } = await import("../src/levels.js");
const { sdk } = await import("../src/sdk.js");
const { diagnosticsEvents } = await import("../src/telemetry.js");
const ON = { ...FEATURES, bossInput: true };

function bossRun(n) {
  const def = levelDef(n);
  const board = Array(30).fill(0);
  def.goal.forEach((g, i) => { board[i * 2] = g.level; }); // goal tiers on the frozen board
  S.state.board = board; S.state.upgrades.shield = 0;
  return { n, diff: "normal", def, bossPending: false };
}
const play = (b, { taps, tapEvery = 0.8, maxSeconds = 600 }) => { // a player tapping `taps` times, one every tapEvery seconds
  let next = tapEvery, done = 0;
  for (let t = 0; t < maxSeconds && !b.done; t += 0.1) { B.stepBoss(b, 0.1); if (done < taps && t >= next) { B.tapBoss(b); done += 1; next += tapEvery; } }
  return b;
};

test("flag is off in production config; boss levels are exactly levels 6/12/18/24/30", () => {
  assert.equal(B.bossEnabled(), false);
  assert.deepEqual([6, 12, 18, 24, 30].map((n) => levelDef(n).boss), [true, true, true, true, true]);
  assert.deepEqual([1, 5, 7, 11, 13, 29].map((n) => levelDef(n).boss), [false, false, false, false, false, false]);
});

test("levelOutcome: non-boss and flag-off behave as before; boss with flag goes pending", () => {
  const base = { boss: false, flag: true, pending: false, goalMet: true, noSpawns: false, hasPair: false };
  assert.equal(B.levelOutcome(base), "win");                                  // non-boss level
  assert.equal(B.levelOutcome({ ...base, boss: true, flag: false }), "win");  // flag off
  assert.equal(B.levelOutcome({ ...base, boss: true }), "bossPending");
  assert.equal(B.levelOutcome({ ...base, goalMet: false, noSpawns: true }), "lose");
  assert.equal(B.levelOutcome({ ...base, goalMet: false }), "none");
});

test("boss-pending can never produce a loss or a second win", () => {
  const pending = { boss: true, flag: true, pending: true };
  for (const goalMet of [true, false]) for (const noSpawns of [true, false]) for (const hasPair of [true, false])
    assert.equal(B.levelOutcome({ ...pending, goalMet, noSpawns, hasPair }), "wait");
});

test("zero taps can never win, and defenders alone deal at most the share", () => {
  for (const n of [6, 12, 18, 24, 30]) {
    const b = B.createBoss(bossRun(n), ON);
    play(b, { taps: 0, maxSeconds: 3600 });
    assert.equal(b.done, false, `level ${n}`);
    assert.ok(b.defDealt <= b.maxHp * ON.bossDefenderShare + 1e-9);
    assert.ok(Math.abs(b.defDealt - b.maxHp * ON.bossDefenderShare) < 1e-6); // and they do reach the share
    assert.ok(B.bossHpLeft(b) > 0);
  }
});

test("enough taps win; one tap short does not", () => {
  const b = play(B.createBoss(bossRun(6), ON), { taps: ON.bossTapsToWin });
  assert.equal(b.won, true); assert.equal(b.taps, ON.bossTapsToWin);
  const c = play(B.createBoss(bossRun(6), ON), { taps: ON.bossTapsToWin - 1, maxSeconds: 3600 });
  assert.equal(c.done, false);
  assert.equal(play(B.createBoss(bossRun(30), ON), { taps: 20 }).won, true);
});

test("weakness multiplier is applied to damage and shown per defender", () => {
  const run = bossRun(12); const b = B.createBoss(run, ON);
  assert.ok(b.weak >= 2);
  const rows = B.defenderRows(b);
  assert.ok(rows.some((r) => r.mult === 2) && rows.some((r) => r.mult === 1));
  assert.ok(new Set(rows.map((r) => r.dps)).size > 1);                          // not the same number for every item (a x2 tier can tie the next tier up, hence the x2 tag)
  for (const d of b.defenders) assert.equal(d.dps, 0.5 * 2 ** (d.level - 1) * d.mult);
  const weakRow = rows.find((r) => r.mult === 2);
  assert.equal(weakRow.dps, 2 * 0.5 * 2 ** (weakRow.level - 1));
});

test("chapter HP scales per config and chapter 5 has the Sour King title", () => {
  const hp = [6, 12, 18, 24, 30].map((n) => B.createBoss(bossRun(n), ON).maxHp);
  assert.deepEqual(hp, [280, 644, 728, 1624, 2240]);
  assert.equal(B.bossTitle(4), "Sour King"); assert.equal(B.bossTitle(0), null);
});

test("retreat keeps the boss pending, 'Face the boss' starts a fresh winnable fight, retreat never touches ads", async () => {
  const run = bossRun(6); B.enterBossPending(run);
  assert.equal(run.bossPending, true); assert.equal(B.bossBlocksAds(), true);
  const first = B.createBoss(run, ON); B.trackBossStart(first); play(first, { taps: 3, maxSeconds: 5 });
  const before = diagnosticsEvents().length;
  B.retreatBoss(run, first);
  assert.equal(run.bossPending, true); assert.equal(B.bossBlocksAds(), true);
  const names = diagnosticsEvents().slice(before).map((e) => e.name);
  assert.deepEqual(names, ["boss_tap_count", "boss_retreat"]);
  assert.equal(names.some((n) => n === "ad_opportunity"), false);
  assert.equal(await sdk.midgameAd(), false);                                   // limiter path is blocked while pending
  assert.equal(diagnosticsEvents().at(-1).reason, "boss_fight");
  const again = play(B.createBoss(run, ON), { taps: 13 });                      // reopen from the board
  assert.equal(again.won, true);
  B.winBoss(run, again);
  assert.equal(run.bossPending, false); assert.equal(B.bossBlocksAds(), false);
  const end = diagnosticsEvents().filter((e) => e.name === "boss_end").at(-1);
  assert.equal(end.result, "won"); assert.equal(end.taps, 13); assert.ok(end.seconds > 0); assert.equal(typeof end.weakMatch, "boolean"); assert.ok(end.defenderDamage > 0);
});

test("the tap cue turns on exactly when defenders reach the cap, and tap progress fills with taps", () => {
  const b = B.createBoss(bossRun(6), ON);
  assert.equal(B.bossCueOn(b), false); assert.equal(B.bossTapProgress(b), 0);
  while (b.defDealt < b.cap - 1e-6) { assert.equal(B.bossCueOn(b), false); B.stepBoss(b, 0.1); }
  assert.equal(B.bossCueOn(b), true);                      // defenders at the cap: "Tap to finish it!"
  assert.equal(B.bossTapProgress(b), 0);
  for (let i = 0; i < 6; i += 1) B.tapBoss(b);
  assert.ok(Math.abs(B.bossTapProgress(b) - 6 / ON.bossTapsToWin) < 1e-9);
  for (let i = 0; i < 7; i += 1) B.tapBoss(b);
  assert.equal(b.won, true); assert.equal(B.bossCueOn(b), false); assert.equal(B.bossTapProgress(b), 1);
});

test("retreat keeps the fight's damage and taps for the level run; defenders do not progress while away", () => {
  const run = bossRun(6); B.enterBossPending(run);
  const first = B.bossFightFor(run, ON);
  play(first, { taps: 5, maxSeconds: 6 });
  const snap = { taps: first.taps, def: first.defDealt, tap: first.tapDealt, time: first.time };
  B.retreatBoss(run, first);
  const again = B.bossFightFor(run, ON);
  assert.equal(again, first);                                   // same fight, not a fresh one
  assert.deepEqual({ taps: again.taps, def: again.defDealt, tap: again.tapDealt, time: again.time }, snap);
  assert.equal(snap.taps, 5); assert.ok(snap.def > 0);
  const done = play(again, { taps: 8, tapEvery: 0.3 });         // 5 + 8 = 13 taps in total
  assert.equal(done.won, true); assert.equal(done.taps, 13);
  assert.notEqual(B.bossFightFor(bossRun(6), ON), first);       // a new level run starts a new fight
});
