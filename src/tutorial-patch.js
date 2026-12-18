// Tutorial step 4: one transient, hp-1 sour patch beside a mergeable pair.
// The patch lives only in this module's memory, never in `state`, so it can never be saved or loaded.
import { FEATURES } from "./features.js";
import { orthogonalNeighbors, resolveAdjacentPatches } from "./sour-patch-rules.js";

export const step4Enabled = (features = FEATURES) => Boolean(features.sourPatch && features.tutorialStep4);

// Offer only right after the guide paid out in this session, for a player who started the guide in this session.
export const canArmStep4 = ({ reward, freshGuideSession, inQuest }, features = FEATURES) =>
  Boolean(step4Enabled(features) && reward && freshGuideSession && !inQuest);

// Deterministic pick. Walks mergeable pairs (lowest tier first, then lowest cell index) and, for each,
// the empty cells in index order. The first empty cell touching a pair cell wins, so one merge onto
// that pair cell (any result is tier 2+, hp is 1) is enough to clear it.
// Needs a second empty cell left over so spawning keeps working while the patch is up.
export function pickStep4Patch(board, cells, { isBlocked = () => false, maxTier = 8, cols = 5, rows = 6 } = {}) {
  const usable = (i) => i < cells && !isBlocked(i);
  const empty = []; for (let i = 0; i < cells; i += 1) if (!board[i] && usable(i)) empty.push(i);
  if (empty.length < 2) return null;
  const byTier = new Map();
  for (let i = 0; i < cells; i += 1) { const tier = board[i]; if (tier && tier < maxTier && usable(i)) byTier.set(tier, [...(byTier.get(tier) || []), i]); }
  for (const tier of [...byTier.keys()].sort((a, b) => a - b)) {
    const group = byTier.get(tier);
    for (let a = 0; a < group.length; a += 1) for (let b = a + 1; b < group.length; b += 1) {
      for (const cell of empty) {
        const near = orthogonalNeighbors(cell, cols, rows);
        if (near.includes(group[a]) || near.includes(group[b])) return { cell, weakness: tier + 1, hp: 1, pair: [group[a], group[b]] };
      }
    }
  }
  return null;
}

// Cells to highlight right now. dests: drop here and the merge touches the patch (clears it). partners: the matching candy to drag.
export function step4Targets(board, cells, patchCell, { isBlocked = () => false, maxTier = 8, cols = 5, rows = 6 } = {}) {
  const near = new Set(orthogonalNeighbors(patchCell, cols, rows)); const dests = new Set(); const partners = new Set();
  for (const i of near) {
    const tier = board[i]; if (!tier || tier >= maxTier || i >= cells || isBlocked(i)) continue;
    for (let j = 0; j < cells; j += 1) if (j !== i && board[j] === tier && !isBlocked(j)) { dests.add(i); partners.add(j); }
  }
  for (const i of dests) partners.delete(i);
  const sorted = (set) => [...set].sort((a, b) => a - b);
  return { dests: sorted(dests), partners: sorted(partners) };
}

/* ---------- live session store (never persisted) ---------- */
let live = null;
export const step4Active = () => live !== null;
export const step4Patch = (cell) => (live && live.cell === cell ? { monsterKey: live.monsterKey, weakness: live.weakness, hp: live.hp } : null);
export const step4Cell = () => (live ? live.cell : -1);
// seconds = whole seconds since the patch appeared (startStep4), rounded to nearest; ms is the raw value.
export const step4Info = (now = Date.now()) => (live ? { ...live, ms: now - live.shownAt, seconds: Math.round((now - live.shownAt) / 1000) } : null);
// Shaped like Phase 2 sourCells so isSourBlocked() treats it as a blocked cell.
export const step4Blocked = () => (live ? { [live.cell]: { sour: { monsterKey: live.monsterKey, weakness: live.weakness, hp: live.hp } } } : null);
export function startStep4(pick, monsterKey, now = Date.now()) { live = { ...pick, monsterKey, shownAt: now, merges: 0 }; return step4Info(); }
export function endStep4(now = Date.now()) { const info = step4Info(now); live = null; return info; }

// Call after every Factory merge. Returns { cleared, info } and ends the step when the patch is cleared.
export function resolveStep4Merge(mergeCell, resultTier, now = Date.now()) {
  if (!live) return { cleared: false };
  live.merges += 1;
  const result = resolveAdjacentPatches(step4Blocked(), mergeCell, resultTier);
  if (!result.cleared.length) return { cleared: false };
  const info = step4Info(now); live = null;
  return { cleared: true, info, cell: info.cell };
}
