// Report-only Quest simulator. It never edits levels or config: tuning scenarios are applied to a COPY of each level's patches.
globalThis.__PLATFORM__ ??= "crazygames";
const { patchesFor, patchSpreadEvery, levelDef, TOTAL_LEVELS, PER_CHAPTER } = await import("../../src/levels.js");
const { resolveAdjacentPatches, spreadFogOnSpawn, findFreeCell, isSourBlocked, orthogonalNeighbors } = await import("../../src/sour-patch-rules.js");
export { patchesFor, patchSpreadEvery, levelDef, TOTAL_LEVELS, PER_CHAPTER };

// strategy: "greedy"  = the original report bot (merge the first pair it finds, destroying goal items freely)
//           "patch"   = greedy, but first prefers merges next to a patch (weakness result first, then any damage)
//           "smart"   = "patch" plus goal awareness: never merges a pair that would drop a needed goal tier below its quantity
// scenario  = tuning copy applied to the patches: { patchFilter(def, patches), bonusPerPatch, sweetenRequired(def), spreadOff }
// attention (0..1): chance per turn that the patch-aware bots actually look for a merge next to a patch (1 = always; ~0.3 = a casual player).
export function simulate(def, { strategy = "greedy", withPatches = false, trial = 0, scenario = {}, attention = 1 } = {}) {
  let patches = withPatches ? patchesFor(def.chapter, def.n, "normal") : [];
  if (withPatches && scenario.patchFilter) patches = scenario.patchFilter(def, patches);
  const sweetenRequired = withPatches && patches.length > 0 && (scenario.sweetenRequired ? scenario.sweetenRequired(def) : true);
  const spreadEvery = withPatches && !scenario.spreadOff ? patchSpreadEvery(def.chapter, def.n) : 0;
  const board = [...def.start];
  let cells = Object.fromEntries(patches.map((p) => [p.cell, { sour: { monsterKey: "monsterLemon", weakness: p.weakness, hp: p.hp } }]));
  const budget = def.spawns + (withPatches ? (scenario.bonusPerPatch || 0) * patches.length : 0);
  let spawns = budget; let spawnCount = 0; let cleared = 0; let merges = 0; let peakBlocked = patches.length; let everMergeGoalMet = false;
  let seed = def.n * 12347 + trial * 7919; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let seed2 = def.n * 3571 + trial * 104729; const rand2 = () => { seed2 = (seed2 * 1664525 + 1013904223) >>> 0; return seed2 / 4294967296; };
  const req = {}; for (const g of def.goal) req[g.level] = (req[g.level] || 0) + g.qty;
  const countOf = (t) => { let n = 0; for (let i = 0; i < def.cells; i += 1) if (board[i] === t) n += 1; return n; };
  const mergeGoalMet = () => def.goal.every((g) => countOf(g.level) >= g.qty);
  const sweetenMet = () => cleared >= patches.length;
  const done = () => mergeGoalMet() && (!sweetenRequired || sweetenMet());
  // smart rule: shortfall of each needed tier propagates down; a pair at tier t may merge if tier t+1 is short or a spare pair exists
  const shortfall = () => { const S = {}; for (let t = 8; t >= 1; t -= 1) { const d = (req[t] || 0) + 2 * (S[t + 1] || 0); S[t] = Math.max(0, d - countOf(t)); } return S; };
  const finish = (won, reason) => ({ won, reason, budget, spawnsUsed: budget - spawns, mergeGoalMet: mergeGoalMet(), sweetenMet: sweetenMet(), everMergeGoalMet, peakBlocked, patches: patches.length, cleared, merges, maxTier: Math.max(0, ...board.slice(0, def.cells)) });
  for (let turn = 0; turn < 400; turn += 1) {
    if (mergeGoalMet()) everMergeGoalMet = true;
    if (done()) return finish(true, "won");
    const blockedNow = Object.keys(cells).length; if (blockedNow > peakBlocked) peakBlocked = blockedNow;
    const S = strategy === "smart" ? shortfall() : null; const byTier = new Map();
    for (let i = 0; i < def.cells; i += 1) { const t = board[i]; if (!t || t >= 8 || isSourBlocked(cells, i)) continue; if (!byTier.has(t)) byTier.set(t, []); byTier.get(t).push(i); }
    const allowed = (t, idx) => !S || S[t + 1] > 0 || idx.length - 2 >= (req[t] || 0);
    const firstPairByIndex = () => { const seen = new Map(); for (let i = 0; i < def.cells; i += 1) { const t = board[i]; if (!t || t >= 8 || isSourBlocked(cells, i)) continue; if (seen.has(t)) return [seen.get(t), i, i]; seen.set(t, i); } return null; };
    let pick = null; const live = Object.entries(cells).filter(([, c]) => c.sour);
    if (strategy !== "greedy" && live.length && (attention >= 1 || rand2() < attention)) { // patch-aware: weakness-result merges next to a patch first, then any merge next to a patch
      let best = 0; const freeNeighbors = new Set();
      for (const [pc] of live) for (const nb of orthogonalNeighbors(Number(pc))) if (nb < def.cells && !board[nb] && !isSourBlocked(cells, nb)) freeNeighbors.add(nb);
      for (const [t, idx] of [...byTier].sort((a, b) => a[0] - b[0])) {
        if (idx.length < 2 || !allowed(t, idx)) continue;
        for (let x = 0; x < idx.length; x += 1) for (let y = x + 1; y < idx.length; y += 1) for (const dest of [idx[x], idx[y], ...freeNeighbors]) {
          let score = 0; for (const nb of orthogonalNeighbors(dest)) { const pt = cells[nb]?.sour; if (pt) score = Math.max(score, t + 1 === pt.weakness ? 3000 : 2000); }
          if (score > best) { best = score; pick = [idx[x], idx[y], dest]; }
        }
      }
    }
    if (!pick) { // otherwise greedy (the smart bot additionally refuses merges that would break the goal)
      if (strategy === "smart") { for (const [t, idx] of [...byTier].sort((a, b) => a[0] - b[0])) if (idx.length >= 2 && allowed(t, idx)) { pick = [idx[0], idx[1], idx[1]]; break; } } else pick = firstPairByIndex();
    }
    if (pick) {
      const [a, b, dest] = pick; const result = board[a] + 1; board[a] = 0; board[b] = 0; board[dest] = result; merges += 1;
      if (withPatches) { const r = resolveAdjacentPatches(cells, dest, result); cells = r.sourCells; cleared += r.cleared.length; }
      continue;
    }
    if (spawns <= 0) return finish(false, "spawns_exhausted");
    const target = findFreeCell(board, def.cells, cells); if (target < 0) return finish(false, "board_full");
    board[target] = rand() < 0.2 ? 2 : 1; spawns -= 1; spawnCount += 1;
    if (withPatches && spreadEvery) cells = spreadFogOnSpawn(cells, board, def.cells, spawnCount, spreadEvery).sourCells;
  }
  return finish(false, "turn_cap");
}
export function rate(n, opts, trials = 200, diff = "normal") {
  const def = levelDef(n, diff); let wins = 0; const reasons = {}; const agg = { bonus: 0, used: 0, usedFail: 0, fails: 0, budget: 0, mergeGoalMet: 0, sweetenMet: 0, ever: 0, peak: 0, overshoot: 0 };
  for (let trial = 0; trial < trials; trial += 1) {
    const r = simulate(def, { ...opts, trial }); wins += Number(r.won); agg.bonus += Number(r.won && r.patches > 0 && r.cleared >= r.patches); reasons[r.reason] = (reasons[r.reason] || 0) + 1;
    agg.used += r.spawnsUsed; agg.budget = r.budget; agg.peak += r.peakBlocked; if (!r.won) { agg.fails += 1; agg.usedFail += r.spawnsUsed; agg.mergeGoalMet += Number(r.mergeGoalMet); agg.sweetenMet += Number(r.sweetenMet); agg.ever += Number(r.everMergeGoalMet); agg.overshoot += Number(r.maxTier > Math.max(...def.goal.map((g) => g.level || 0))); }
  }
  return { n, def, bonusPct: agg.bonus * 100 / trials, wins: wins * 100 / trials, reasons, avgUsed: agg.used / trials, budget: agg.budget, avgPeakBlocked: agg.peak / trials, fails: agg.fails, failMergeGoalMetPct: agg.fails ? agg.mergeGoalMet * 100 / agg.fails : 0, failSweetenMetPct: agg.fails ? agg.sweetenMet * 100 / agg.fails : 0, failEverGoalPct: agg.fails ? agg.ever * 100 / agg.fails : 0, failOvershootPct: agg.fails ? agg.overshoot * 100 / agg.fails : 0 };
}
