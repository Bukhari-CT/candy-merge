import test from "node:test";
import assert from "node:assert/strict";
globalThis.__PLATFORM__ = "crazygames";
const { applyDrop, clearPatchAndFog, findFreeCell, hasMergePair, resolveAdjacentPatches, spreadFogOnSpawn } = await import("../src/sour-patch-rules.js");
const { patchesFor, levelDef } = await import("../src/levels.js");

test("one adjacent weakness merge clears an hp-2 patch", () => {
  const result = resolveAdjacentPatches({ 1: { sour: { monsterKey: "monsterLemon", weakness: 5, hp: 2 } } }, 2, 5);
  assert.equal(result.hits[0].damage, 2);
  assert.equal(result.hits[0].weakness, true);
  assert.deepEqual(result.cleared.map((p) => p.cell), [1]);
});

test("two adjacent tier-2+ merges clear an hp-2 patch", () => {
  let cells = { 1: { sour: { monsterKey: "monsterLemon", weakness: 5, hp: 2 } } };
  cells = resolveAdjacentPatches(cells, 2, 2).sourCells;
  assert.equal(cells[1].sour.hp, 1);
  const second = resolveAdjacentPatches(cells, 2, 2);
  assert.equal(second.cleared.length, 1);
});

test("drop on a patch is rejected without changing the board", () => {
  const board = Array(30).fill(0); board[0] = 1;
  const result = applyDrop(board, 0, 1, 15, { 1: { sour: { hp: 2, weakness: 1 } } });
  assert.equal(result.changed, false);
  assert.deepEqual(result.board, board);
});

test("fog spreads only on the Nth spawn with an eligible neighbor and clears with parent", () => {
  const cells = { 6: { sour: { monsterKey: "monsterLemon", weakness: 1, hp: 2 } } };
  const board = Array(30).fill(0);
  assert.equal(spreadFogOnSpawn(cells, board, 15, 2, 3).fog, null);
  assert.equal(spreadFogOnSpawn(cells, board, 15, 3, 3).fog.cell, 1);
  board[1] = 1;
  assert.equal(spreadFogOnSpawn(cells, board, 15, 3, 3).fog.cell, 5);
  const cleared = clearPatchAndFog({ ...cells, 1: { fog: { parentCell: 6 } } }, 6);
  assert.deepEqual(cleared.sourCells, {});
});

test("patch generation excludes level 1, chapter bosses and Endless, and is deterministic", () => {
  assert.deepEqual(patchesFor(0, 1), []);
  for (const level of [6, 12, 18, 24, 30]) assert.deepEqual(patchesFor(Math.floor((level - 1) / 6), level), []);
  assert.deepEqual(patchesFor("endless", 1), []);
  assert.deepEqual(patchesFor(2, 14, "hard"), patchesFor(2, 14, "hard"));
});

test("generation uses only open unlocked cells and retains two empty cells", () => {
  const impossible = [];
  for (let n = 1; n <= 30; n += 1) for (const diff of ["relaxed", "normal", "hard"]) {
    const patches = patchesFor(Math.floor((n - 1) / 6), n, diff);
    const def = levelDef(n, diff);
    const cells = new Set(patches.map((p) => p.cell));
    const startUnits = def.start.reduce((sum, tier) => sum + (tier ? 2 ** (tier - 1) : 0), 0);
    const cannotMakeWeakness = patches.some((p) => startUnits + def.spawns * 2 < 2 ** (p.weakness - 1));
    if (patches.length && (cells.size !== patches.length || patches.some((p) => p.cell >= def.cells || def.start[p.cell]) || def.cells - patches.length < 2 || cannotMakeWeakness)) impossible.push({ level: n, diff, cannotMakeWeakness });
  }
  assert.deepEqual(impossible, []);
});

test("blocked cells are excluded from spawn and merge-pair checks", () => {
  const board = Array(30).fill(0); board[0] = 1; board[1] = 1;
  const blocked = { 0: { sour: { hp: 2 } }, 1: { fog: { parentCell: 0 } } };
  assert.equal(findFreeCell(Array(30).fill(0), 2, { 0: { fog: { parentCell: 6 } } }), 1);
  assert.equal(hasMergePair(board, 2, blocked), false);
});
