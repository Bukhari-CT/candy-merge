// Report-only greedy simulation; it never edits levels or tunes their config.
globalThis.__PLATFORM__ = "crazygames";
const { patchesFor, patchSpreadEvery, levelDef, TOTAL_LEVELS } = await import("../src/levels.js");
const { resolveAdjacentPatches, spreadFogOnSpawn, findFreeCell, isSourBlocked } = await import("../src/sour-patch-rules.js");

function run(def, withPatches, trial) {
  const patches = withPatches ? patchesFor(def.chapter, def.n, "normal") : [];
  const board = [...def.start]; let cells = Object.fromEntries(patches.map((p) => [p.cell, { sour: { monsterKey: "monsterLemon", weakness: p.weakness, hp: p.hp } }]));
  let cleared = 0; let spawns = def.spawns; let spawnCount = 0; let seed = def.n * 12347 + trial * 7919;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const done = () => def.goal.every((g) => board.filter((tier) => tier === g.level).length >= g.qty) && (!withPatches || cleared >= patches.length);
  for (let turn = 0; turn < 300; turn += 1) {
    if (done()) return true;
    let pair = null; const seen = new Map();
    for (let i = 0; i < def.cells; i += 1) {
      const tier = board[i]; if (!tier || tier >= 8 || isSourBlocked(cells, i)) continue;
      if (seen.has(tier)) { pair = [seen.get(tier), i]; break; } seen.set(tier, i);
    }
    if (pair) {
      const [from, to] = pair; const resultTier = board[from] + 1; board[to] = resultTier; board[from] = 0;
      if (withPatches) {
        const result = resolveAdjacentPatches(cells, to, resultTier); cells = result.sourCells; cleared += result.cleared.length;
      }
      continue;
    }
    if (spawns <= 0) return false;
    const target = findFreeCell(board, def.cells, cells); if (target < 0) return false;
    board[target] = rand() < 0.2 ? 2 : 1; spawns -= 1; spawnCount += 1;
    if (withPatches) cells = spreadFogOnSpawn(cells, board, def.cells, spawnCount, patchSpreadEvery(def.chapter, def.n)).sourCells;
  }
  return false;
}

const TRIALS = 100;
console.log("level,baseline_clear_rate,sour_patch_clear_rate,difference_percentage_points");
for (let n = 1; n <= TOTAL_LEVELS; n += 1) {
  const def = levelDef(n, "normal"); let base = 0; let patched = 0;
  for (let trial = 0; trial < TRIALS; trial += 1) { base += Number(run(def, false, trial)); patched += Number(run(def, true, trial)); }
  const baseRate = base * 100 / TRIALS; const patchedRate = patched * 100 / TRIALS;
  console.log(`${n},${baseRate.toFixed(0)}%,${patchedRate.toFixed(0)}%,${(patchedRate - baseRate).toFixed(0)}`);
}
