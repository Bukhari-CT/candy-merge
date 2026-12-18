// Sugarvale Quest: handcrafted-feeling levels generated from a formula (pure logic, simulated in Node).
import { COLS, MAX_LEVEL, SIZE } from "./state.js";
import { FEATURES } from "./features.js";

export const TOTAL_LEVELS = 30;
export const PER_CHAPTER = 6;
export const CHAPTERS = [
  { id: "factory", name: "chFactory", hero: "barry", boss: "monsterLemon", cells: 15 },
  { id: "bakery", name: "chBakery", hero: "mia", boss: "monsterPickle", cells: 15 },
  { id: "fair", name: "chFair", hero: "pip", boss: "monsterGrape", cells: 20 },
  { id: "pond", name: "chPond", hero: "fred", boss: "monsterBerry", cells: 20 },
  { id: "mill", name: "chMill", hero: "finn", boss: "sourking", cells: 25 },
];
export const DIFFS = { relaxed: { slack: 1.6, reward: 0.7 }, normal: { slack: 1, reward: 1 }, hard: { slack: 0.7, reward: 1.5 } };

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const unitsOf = (level) => 2 ** (level - 1);

function baseLevelDef(n, diff = "normal") {
  const chapter = Math.floor((n - 1) / PER_CHAPTER); const idx = (n - 1) % PER_CHAPTER; const p = (n - 1) / (TOTAL_LEVELS - 1);
  const top = Math.min(7, 3 + Math.round(p * 4) + (idx === PER_CHAPTER - 1 ? 1 : 0));
  const patterns = [
    [{ level: top, qty: 1 }],
    [{ level: top - 1, qty: 2 }],
    [{ level: top, qty: 1 }, { level: top - 2, qty: 2 }],
    [{ level: top - 1, qty: 2 }, { level: top - 2, qty: 1 }],
    [{ level: top, qty: 1 }, { level: top - 1, qty: 1 }],
    [{ level: top, qty: 1 }, { level: top - 1, qty: 1 }, { level: top - 2, qty: 1 }],
  ];
  const goal = patterns[idx];
  const cells = CHAPTERS[chapter].cells;
  const units = goal.reduce((s, g) => s + g.qty * unitsOf(g.level), 0);
  const rand = rng(n * 7919);
  const start = Array(SIZE).fill(0); let remaining = Math.max(3, Math.floor(units * 0.15));
  while (remaining >= 1) {
    const tier = Math.min(3, 1 + Math.floor(rand() * 3)); const free = []; for (let i = 0; i < cells; i += 1) if (!start[i]) free.push(i);
    if (!free.length) break; start[free[Math.floor(rand() * free.length)]] = tier; remaining -= unitsOf(tier);
  }
  const startUnits = start.reduce((s, l) => s + (l ? unitsOf(l) : 0), 0);
  const slackBase = 1.22 - 0.2 * p;
  // Minimum applies before the difficulty multiplier, so Relaxed gets clearly more spawns and Hard clearly fewer.
  const base = Math.max(8, Math.ceil(((units - startUnits) / 1.2) * slackBase));
  const spawns = Math.max(4, Math.round(base * DIFFS[diff].slack));
  return { n, chapter, idx, goal, cells, start, spawns, hero: CHAPTERS[chapter].hero, boss: idx === PER_CHAPTER - 1 };
}

export function patchesFor(chapter, level, difficulty = "normal") {
  if (!Number.isInteger(chapter) || !Number.isInteger(level) || level <= 1 || Math.floor((level - 1) / PER_CHAPTER) !== chapter || (level - 1) % PER_CHAPTER === PER_CHAPTER - 1) return [];
  const cfg = FEATURES.sourPatchChapters.find((item) => item.chapter === chapter);
  const chapterLevel = level - chapter * PER_CHAPTER;
  if (!cfg || chapterLevel < cfg.fromLevel || chapterLevel > cfg.toLevel) return [];
  const base = baseLevelDef(level, difficulty);
  const candidates = [];
  for (let cell = 0; cell < base.cells; cell += 1) if (!base.start[cell]) candidates.push(cell);
  const rand = rng(level * 7919 + chapter * 104729 + Object.keys(DIFFS).indexOf(difficulty) * 15485863);
  const count = cfg.patches[0] + Math.floor(rand() * (cfg.patches[1] - cfg.patches[0] + 1));
  if (candidates.length - count < FEATURES.sourPatchMinOpenCells) return [];
  const weakness = Math.min(...base.goal.map((goal) => goal.level));
  const patches = [];
  for (let i = 0; i < count; i += 1) {
    const pick = i + Math.floor(rand() * (candidates.length - i));
    [candidates[i], candidates[pick]] = [candidates[pick], candidates[i]];
    const hp = cfg.hp[0] + Math.floor(rand() * (cfg.hp[1] - cfg.hp[0] + 1));
    patches.push({ cell: candidates[i], weakness, hp });
  }
  return patches;
}

export function patchSpreadEvery(chapter, level) {
  if ((level - 1) % PER_CHAPTER === PER_CHAPTER - 1) return 0;
  return FEATURES.sourPatchChapters.find((item) => item.chapter === chapter)?.spreadEvery || 0;
}

export function levelDef(n, diff = "normal") {
  const def = baseLevelDef(n, diff);
  const patches = FEATURES.sourPatch ? patchesFor(def.chapter, n, diff) : [];
  return {
    ...def,
    goal: patches.length ? [...def.goal.map((goal) => ({ ...goal })), { type: "sweeten", qty: patches.length }] : def.goal.map((goal) => ({ ...goal })),
    patches,
    spreadEvery: patches.length ? patchSpreadEvery(def.chapter, n) : 0,
  };
}

export const goalProgress = (goal, board, run = null) => goal.map((g) => ({ ...g, have: g.type === "sweeten" ? (run?.patchesCleared || 0) : board.filter((l) => l === g.level).length }));
export const goalMet = (goal, board, run = null) => goalProgress(goal, board, run).every((g) => g.have >= g.qty);
export function hasPair(board, cells, sourCells = {}) {
  const seen = new Set();
  for (let i = 0; i < cells; i += 1) { const l = board[i]; if (!l || l >= MAX_LEVEL || sourCells[i]?.sour || sourCells[i]?.fog) continue; if (seen.has(l)) return true; seen.add(l); }
  return false;
}
export const starsFor = (left, total) => (left / total >= 0.25 ? 3 : left / total >= 0.08 ? 2 : 1);
export function rewardsFor(n, stars, prevStars, diff) {
  const d = DIFFS[diff]; const improved = stars > prevStars;
  return { coins: Math.round((120 + 50 * n) * d.reward * (0.6 + 0.4 * stars) * (improved ? 1 : 0.4)), gems: improved ? Math.round((stars - prevStars + 1) * d.reward) : 0 };
}
export const chapterOf = (n) => Math.floor((n - 1) / PER_CHAPTER);
export { COLS };

/* ---------- story ---------- */
export const SPEAKERS = { granny: "Granny Pearl", barry: "Barry", mia: "Mia", finn: "Finn", pip: "Pip", fred: "Fred", cathy: "Cathy", sourking: "The Sour King" };
export const STORY = {
  intro: [
    [["granny", "Hello, my sweet sprout! If you're reading this note, I've gone into the Sour Fog to find the Sour King."], ["granny", "The factory is yours now. Keep the machines humming, and look after Sugarvale for me."], ["barry", "Granny Pearl vanished three days ago! The monsters ate half the street's sugar. Help me restart these old machines!"]],
    [["mia", "Welcome to Bakery Lane! My ovens went cold when the Sour Moon rose. Warm them up with some sweets?"], ["granny", "Mia always did bake the best sprinkle buns. Her ovens remember my recipes."]],
    [["pip", "The Fair Grounds are dark and the rides are silent. We need candy to power the lights!"], ["pip", "Granny Pearl used to run the ring-toss. She always kept a page of her notebook behind the prizes."]],
    [["fred", "Ribbit. The pond has gone gray, and the frogs have stopped singing."], ["fred", "Some candy might remind them how. Can you help?"]],
    [["finn", "The sour trails all lead here, to the Old Mill. The Sour King is hiding inside."], ["cathy", "I brought Granny's notebook. We have four pages. The last one must be in there!"], ["granny", "(a faint voice) Sprout... be brave. The King isn't what he seems..."]],
  ],
  outro: [
    [["barry", "The machines are humming! Look, a page of Granny's recipe book was stuck in the gears!"], ["granny", "Page 1: 'A sprinkle of courage makes any candy sweeter.' Recipe pages give you a permanent +3% income."]],
    [["mia", "My ovens are glowing again! And there was a page in the flour tin!"], ["granny", "Page 2: 'Warm hearts bake the best treats.'"]],
    [["pip", "The lights are back on! The page was taped behind the prize shelf, just like I remembered."], ["granny", "Page 3: 'Joy is the secret ingredient.'"]],
    [["fred", "Ribbit ribbit! The frogs are singing! There was a page under the biggest lily pad."], ["granny", "Page 4: 'Even the grumpiest creature loves something sweet.'"]],
    [["sourking", "...It's sweet. Why is it so... sweet? Nobody ever gave me candy before."], ["granny", "My sprouts! The Sour King just needed a friend, and a piece of candy."], ["granny", "Page 5: 'Share your sweets, and the whole world turns pink.' Sugarvale is colorful again, thanks to you!"]],
  ],
};
