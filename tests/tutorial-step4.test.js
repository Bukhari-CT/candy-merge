import test from "node:test";
import assert from "node:assert/strict";
globalThis.__PLATFORM__ = "crazygames";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const T = await import("../src/tutorial-patch.js");
const S = await import("../src/state.js");
const { advanceGuide } = await import("../src/guide.js");
const { FEATURES } = await import("../src/features.js");
const ON = { ...FEATURES, sourPatch: true, tutorialStep4: true };

const boardWith = (cells) => { const b = Array(30).fill(0); for (const [i, v] of Object.entries(cells)) b[i] = v; return b; };
const reset = () => { T.endStep4(); store.clear(); };

test("not offered with the flag off, without sourPatch, after a skipped or finished guide, or for returning players", async () => {
  const base = { reward: { coins: 1000 }, freshGuideSession: true, inQuest: false };
  assert.equal(T.canArmStep4(base, ON), true);
  assert.equal(T.canArmStep4(base, { ...ON, tutorialStep4: false }), false);
  assert.equal(T.canArmStep4(base, { ...ON, sourPatch: false }), false);
  assert.equal(T.canArmStep4({ ...base, freshGuideSession: false }, ON), false);
  assert.equal(T.canArmStep4({ ...base, inQuest: true }, ON), false);
  // Production defaults: step 4 is off outside staging.
  assert.equal(T.step4Enabled(), false);
  await S.loadState();
  S.state.guide = { step: 0, done: true, welcomed: true }; // skipped or already complete: advanceGuide pays nothing
  assert.equal(advanceGuide(), null);
  assert.equal(T.canArmStep4({ reward: advanceGuide(), freshGuideSession: true, inQuest: false }, ON), false);
});

test("pick is deterministic, adjacent to a pair cell, and keeps a second empty cell", () => {
  const board = boardWith({ 0: 1, 1: 1, 2: 3 });
  const a = T.pickStep4Patch(board, 15); const b = T.pickStep4Patch(board, 15);
  assert.deepEqual(a, b);
  assert.deepEqual(a.pair, [0, 1]); assert.equal(a.cell, 5); assert.equal(a.hp, 1); assert.equal(a.weakness, 2);
  assert.equal(T.pickStep4Patch(boardWith({ 0: 1, 1: 2 }), 15), null); // no pair
  const nearlyFull = Array(15).fill(1).concat(Array(15).fill(0)); nearlyFull[14] = 0;
  assert.equal(T.pickStep4Patch(nearlyFull, 15), null); // only one empty cell
  assert.equal(T.pickStep4Patch(board, 15, { isBlocked: (i) => i === 5 || i === 6 || i === 2 || i === 3 || i === 4 || i > 6 }), null);
});

test("patch is never in the saved board, and a save made mid-step loads clean", async () => {
  reset(); await S.loadState();
  S.state.board = boardWith({ 0: 1, 1: 1, 2: 3 });
  const pick = T.pickStep4Patch(S.state.board, S.unlockedCells());
  T.startStep4(pick, "monsterLemon");
  const before = JSON.stringify(S.state.board);
  S.persist();
  const saved = store.get(S.STORAGE_KEY);
  assert.ok(saved);
  assert.equal(/monsterLemon|sourCells|tutorial|step4|"sour"/.test(saved), false);
  assert.equal(JSON.stringify(JSON.parse(saved).board), before);
  assert.equal(JSON.parse(saved).board[pick.cell], 0);
  // "reload": the module store is gone and the board is plain.
  T.endStep4();
  const loaded = await S.loadState();
  assert.deepEqual(loaded.board.slice(0, 6), [1, 1, 3, 0, 0, 0]);
  assert.equal(S.freeCell(), 3);
  assert.equal(T.step4Active(), false);
});

test("spawns and gifts never target the patch cell", async () => {
  reset(); await S.loadState();
  S.state.board = boardWith({ 0: 1, 1: 1 });
  T.startStep4({ cell: 2, weakness: 2, hp: 1, pair: [0, 1] }, "monsterLemon");
  const seen = [];
  for (let n = 0; n < 12; n += 1) { const c = S.freeCell(); assert.notEqual(c, 2); seen.push(c); S.state.board[c] = 5; }
  assert.equal(S.freeCell(), -1); // only the patch cell is left: the UI drops the patch in this case
  T.endStep4();
  assert.equal(S.freeCell(), 2);
});

test("one adjacent merge of tier 2+ clears it; a non-adjacent merge does not", () => {
  reset();
  T.startStep4({ cell: 6, weakness: 2, hp: 1, pair: [0, 1] }, "monsterLemon");
  assert.equal(T.resolveStep4Merge(14, 2).cleared, false); // far away
  assert.equal(T.step4Active(), true);
  const r = T.resolveStep4Merge(7, 2); // 7 is right of 6
  assert.equal(r.cleared, true); assert.equal(r.info.merges, 2); assert.equal(r.cell, 6);
  assert.equal(T.step4Active(), false);
});

test("skipping removes only the patch and leaves the board and coins untouched", async () => {
  reset(); await S.loadState();
  S.state.board = boardWith({ 0: 2, 1: 2, 5: 4 }); S.state.coins = 321;
  const snapshot = JSON.stringify(S.state);
  T.startStep4(T.pickStep4Patch(S.state.board, S.unlockedCells()), "monsterLemon");
  assert.equal(JSON.stringify(S.state), snapshot); // starting changes nothing in state
  T.endStep4();
  assert.equal(JSON.stringify(S.state), snapshot);
});

test("highlight marks the drop cell next to the patch and its partner only", () => {
  const board = boardWith({ 0: 1, 1: 1, 12: 2, 13: 2 });
  
  assert.deepEqual(T.step4Targets(board, 15, 5), { dests: [0], partners: [1] }); // drop 1 onto 0: result lands next to the patch
});

/* ---------- ads, events, popups (mocked: no platform, no DOM) ---------- */
globalThis.location = { search: "?debug=1" };
const { sdk } = await import("../src/sdk.js");
const { diagnosticsEvents } = await import("../src/telemetry.js");
const G = await import("../src/event-gates.js");

test("sdk.midgameAd() refuses and logs shown:false / reason while step 4 is live", async () => {
  reset();
  T.startStep4({ cell: 2, weakness: 2, hp: 1, pair: [0, 1] }, "monsterLemon");
  const before = diagnosticsEvents().length;
  assert.equal(await sdk.midgameAd(), false);
  const added = diagnosticsEvents().slice(before);
  assert.deepEqual(added.map((e) => [e.name, e.placement, e.shown, e.reason]), [["ad_opportunity", "interstitial", false, "tutorial_step_4"]]);
  T.endStep4();
  const after = diagnosticsEvents().length;
  await sdk.midgameAd(); // without step 4 the normal limiter decides (no reason tag)
  assert.equal(diagnosticsEvents().slice(after)[0].reason, undefined);
});

test("fire, robber and monster events do not start during step 4, and do otherwise", () => {
  const fire = { fireActive: false, level: 9, now: 10, nextFireAt: 0, warnLeft: 0 };
  const robber = { level: 9, now: 10, nextRobberAt: 0, fireActive: false, warnLeft: 0 };
  assert.equal(G.fireDue({ ...fire, step4: false }), true);
  assert.equal(G.fireDue({ ...fire, step4: true }), false);
  assert.equal(G.robberDue({ ...robber, step4: false }), true);
  assert.equal(G.robberDue({ ...robber, step4: true }), false);
  const idle = { screen: "board", modalCount: 0, inQuest: false };
  assert.equal(G.eventsMayRun({ ...idle, step4: false }), true); // eventTick (monster) runs only when this is true
  assert.equal(G.eventsMayRun({ ...idle, step4: true }), false);
});

test("step 4 never starts while the order / double-coins / Guide complete popups or any panel are open or queued", () => {
  const ok = { screen: "board", inQuest: false, modalCount: 0, queued: 0, popupOpen: false };
  assert.equal(G.step4MayStart(ok), true);
  assert.equal(G.step4MayStart({ ...ok, popupOpen: true }), false);   // order popup with "Double coins (ad)" open
  assert.equal(G.step4MayStart({ ...ok, modalCount: 1, popupOpen: true }), false);
  assert.equal(G.step4MayStart({ ...ok, queued: 1 }), false);          // Guide complete still queued behind it
  assert.equal(G.step4MayStart({ ...ok, modalCount: 1 }), false);      // orders sheet still open
  assert.equal(G.step4MayStart({ ...ok, screen: "menu" }), false);
  assert.equal(G.step4MayStart({ ...ok, inQuest: true }), false);
});

test("seconds is whole seconds since the patch was shown, rounded; ms is exact", () => {
  reset();
  T.startStep4({ cell: 6, weakness: 2, hp: 1, pair: [0, 1] }, "monsterLemon", 1_000_000);
  const r = T.resolveStep4Merge(7, 2, 1_003_400);
  assert.equal(r.info.ms, 3400); assert.equal(r.info.seconds, 3);
  T.startStep4({ cell: 6, weakness: 2, hp: 1, pair: [0, 1] }, "monsterLemon", 0);
  assert.equal(T.endStep4(1_600).seconds, 2);
});
