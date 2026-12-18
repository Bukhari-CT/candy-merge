export const orthogonalNeighbors = (cell, cols = 5, rows = 6) => {
  const x = cell % cols; const y = Math.floor(cell / cols); const out = [];
  if (x > 0) out.push(cell - 1);
  if (x + 1 < cols) out.push(cell + 1);
  if (y > 0) out.push(cell - cols);
  if (y + 1 < rows) out.push(cell + cols);
  return out;
};

export const isSourBlocked = (sourCells, cell) => Boolean(sourCells?.[cell]?.sour || sourCells?.[cell]?.fog);

export function findFreeCell(board, cells, sourCells = {}) {
  for (let i = 0; i < cells; i += 1) if (!board[i] && !isSourBlocked(sourCells, i)) return i;
  return -1;
}

export function hasMergePair(board, cells, sourCells = {}, maxTier = 8) {
  const seen = new Set();
  for (let i = 0; i < cells; i += 1) {
    const tier = board[i];
    if (!tier || tier >= maxTier || isSourBlocked(sourCells, i)) continue;
    if (seen.has(tier)) return true;
    seen.add(tier);
  }
  return false;
}

export function canDrop(board, from, to, cells, sourCells = {}, maxTier = 8) {
  const source = board[from]; const target = board[to];
  if (!source || from === to || from >= cells || to < 0 || to >= cells) return false;
  if (isSourBlocked(sourCells, from) || isSourBlocked(sourCells, to)) return false;
  return !target || target !== source || source < maxTier;
}

export function applyDrop(board, from, to, cells, sourCells = {}, maxTier = 8) {
  if (!canDrop(board, from, to, cells, sourCells, maxTier)) return { board, changed: false };
  const next = board.slice();
  if (!next[to]) { next[to] = next[from]; next[from] = 0; }
  else if (next[from] === next[to] && next[from] < maxTier) { next[to] += 1; next[from] = 0; }
  else [next[from], next[to]] = [next[to], next[from]];
  return { board: next, changed: true };
}

function clearParentAndFog(sourCells, parentCell) {
  const next = { ...sourCells };
  delete next[parentCell];
  const fogCleared = [];
  for (const [cell, entry] of Object.entries(next)) {
    if (entry.fog?.parentCell === parentCell) { delete next[cell]; fogCleared.push(Number(cell)); }
  }
  return { sourCells: next, fogCleared };
}

export function resolveAdjacentPatches(sourCells, mergeCell, resultTier, cols = 5, rows = 6) {
  let next = { ...sourCells }; const hits = []; const cleared = [];
  for (const cell of orthogonalNeighbors(mergeCell, cols, rows)) {
    const patch = next[cell]?.sour;
    if (!patch) continue;
    const weakness = resultTier === patch.weakness;
    const damage = weakness ? 2 : resultTier >= 2 ? 1 : 0;
    if (!damage) continue;
    const hp = patch.hp - damage;
    hits.push({ cell, damage, weakness });
    if (hp <= 0) {
      cleared.push({ cell, monsterKey: patch.monsterKey });
      next = clearParentAndFog(next, cell).sourCells;
    } else next[cell] = { sour: { ...patch, hp } };
  }
  return { sourCells: next, hits, cleared };
}

export function spreadFogOnSpawn(sourCells, board, cells, spawnCount, spreadEvery, cols = 5, rows = 6) {
  if (!spreadEvery || spawnCount <= 0 || spawnCount % spreadEvery !== 0) return { sourCells, fog: null };
  const eligible = [];
  for (const [parentText, entry] of Object.entries(sourCells)) {
    const parentCell = Number(parentText); if (!entry.sour) continue;
    for (const cell of orthogonalNeighbors(parentCell, cols, rows)) {
      if (cell < cells && !board[cell] && !isSourBlocked(sourCells, cell)) eligible.push({ cell, parentCell });
    }
  }
  eligible.sort((a, b) => a.cell - b.cell || a.parentCell - b.parentCell);
  if (!eligible.length) return { sourCells, fog: null };
  const fog = eligible[0];
  return { sourCells: { ...sourCells, [fog.cell]: { fog: { parentCell: fog.parentCell } } }, fog };
}

export function clearPatchAndFog(sourCells, parentCell) {
  const parent = sourCells?.[parentCell]?.sour;
  if (!parent) return { sourCells, cleared: false, fogCleared: [] };
  const result = clearParentAndFog(sourCells, parentCell);
  return { ...result, cleared: true, monsterKey: parent.monsterKey };
}
