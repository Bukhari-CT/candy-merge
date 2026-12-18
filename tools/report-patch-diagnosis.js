// Phase 2b, report only. Diagnoses the sour-patch clear rates and evaluates tuning options on COPIES of the level data (nothing is changed).
//   node tools/report-patch-diagnosis.js [trials]
const { rate, simulate, levelDef, patchesFor, TOTAL_LEVELS, PER_CHAPTER } = await import("./lib/quest-bot.js");
const TRIALS = Number(process.argv[2] || 200); const pct = (x) => `${x.toFixed(0)}%`; const unitsOf = (l) => 2 ** (l - 1);
const chapterOf = (n) => Math.floor((n - 1) / PER_CHAPTER) + 1;
const goalText = (def) => def.goal.map((g) => `${g.qty}x T${g.level}`).join(" + ");
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const reasonText = (r, trials) => Object.entries(r).filter(([k]) => k !== "won").map(([k, v]) => `${k} ${(v * 100 / trials).toFixed(0)}%`).join(", ") || "-";
const patched = []; for (let n = 1; n <= TOTAL_LEVELS; n += 1) if (patchesFor(chapterOf(n) - 1, n, "normal").length) patched.push(n);

console.log("# Phase 2b: sour patch diagnosis and tuning options (report only)\n");
console.log(`Trials per cell: ${TRIALS}. Spawn model as in the game (80% T1, 20% T2). "Normal" difficulty. Bots: **G** greedy (the Phase 2 bot), **P** patch-aware greedy (merges the weakness tier next to a patch first, then any merge next to a patch, otherwise greedy), **S** smart (P plus: never merges a pair that would drop a needed goal tier below its quantity), **C** casual (S, but only looks for a patch-adjacent merge 30% of turns).\n`);

console.log("## 1. Why the greedy bot fails on patched levels\n");
const rows1 = patched.map((n) => { const r = rate(n, { strategy: "greedy", withPatches: true }, TRIALS); const def = r.def; const ps = patchesFor(def.chapter, n, "normal"); const startItems = def.start.filter(Boolean).length; const startUnits = def.start.reduce((s, l) => s + (l ? unitsOf(l) : 0), 0); const need = def.goal.reduce((s, g) => s + g.qty * unitsOf(g.level), 0); const supply = startUnits + def.spawns * 1.2; const w = ps[0].weakness;
  return [n, `${ps.length}x hp${ps.map((p) => p.hp).join("/")} (T${w})`, goalText(def), `${startItems} / ${def.cells - startItems - ps.length}`, `${r.avgUsed.toFixed(1)} / ${r.budget}`, pct(r.wins), reasonText(r.reasons, TRIALS), r.fails ? `${pct(r.failMergeGoalMetPct)} / ${pct(r.failSweetenMetPct)}` : "-", r.fails ? pct(r.failEverGoalPct) : "-", `${need} vs ${supply.toFixed(0)} (${(supply / need).toFixed(2)}x)`, r.avgPeakBlocked.toFixed(1), w >= 2 ? "yes" : "**NO: T1 is never a merge result**"]; });
console.log(table(["lvl", "patches (weakness)", "merge goal", "start items / free cells", "avg spawns used / budget", "G clear", "failure reasons", "at failure: merge goal met / sweeten met", "merge goal ever met", "units needed vs supplied", "avg blocked cells (patch+fog)", "weakness producible by a merge?"], rows1));
console.log(`
Reading (from the columns above):
- Every failure is \`spawns_exhausted\`; \`board_full\` never happens. Patches and fog take only 1-2 cells on chapters 1-3 and 2-8 on chapters 4-5 (the 'avg blocked cells' column), so blocked or full boards are **not** the cause.
- The sweeten goal is the cause. A patch only takes damage from a merge **next to it** (1 damage, 2 if the result is the weakness tier). The greedy bot merges the first pair it finds wherever it is, so patches are almost never hit: the 'sweeten met' figure at failure is 0% on most levels.
- On many levels the greedy bot ALSO loses its merge goal (the 'merge goal met' figure is 0% there): greedy merges the goal items away, exactly the baseline limitation explained in section 2. So the table mixes two bot flaws; the patched table is not a measure of how hard the patches are for a person.
- Spawn budget: the bot spends the whole budget on every failed run (avg used = budget). The units supplied are only 1.03x-1.15x of the units needed from chapter 3 on, so the budget has little slack by design: levels 29 and 30 are cleared only 79-81% of the time by even the perfect bot with no patches.
- **Weakness tier finding (real defect candidate, not a bot artefact):** on levels 3 and 4 the weakness tier is T1 (the lowest goal tier). A merge result is never T1 (results start at T2), so the weakness bonus (2 damage) can never trigger there; those patches need 2 ordinary adjacent merges. Everywhere else the weakness tier is T2 or higher and is produced many times on the way to the goal (each goal item of tier T needs at least 2^(T - weakness) weakness merges).
`);
console.log("## 2. Baseline failures with NO patches (greedy bot)\n");
const rows2 = [4, 10, 16, 22, 28].map((n) => { const r = rate(n, { strategy: "greedy" }, TRIALS); const s = rate(n, { strategy: "smart" }, TRIALS); const def = r.def; const startUnits = def.start.reduce((x, l) => x + (l ? unitsOf(l) : 0), 0); const need = def.goal.reduce((x, g) => x + g.qty * unitsOf(g.level), 0); const supply = startUnits + def.spawns * 1.2;
  return [n, `idx ${def.idx}${def.boss ? " (boss)" : ""}`, goalText(def), def.spawns, `${need} vs ${supply.toFixed(0)} (${(supply / need).toFixed(2)}x)`, pct(r.wins), reasonText(r.reasons, TRIALS), pct(r.failEverGoalPct), pct(r.failOvershootPct), pct(s.wins)]; });
console.log(table(["lvl", "pattern", "goal", "spawn budget", "units needed vs supplied", "G clear", "G failure reasons", "goal ever met before failing", "failed with a tier above the goal on the board", "S (smart) clear"], rows2));
console.log("\nReading: levels 4, 10, 16, 22 and 28 are all chapter-position 4 and use the goal pattern `2x (top-1) + 1x (top-2)`. A greedy bot merges every pair, so the moment it holds two (top-1) items it merges them into a `top` item and the goal cannot be held: every failed run ends with a tier above the goal on the board and the goal was never met (columns 8-9). Level 4 only wins 27% because its budget (2.9x the units needed) lets random spawns occasionally leave the goal tiers unmerged. The units supplied are enough on all five (column 5), so this is a **bot limitation, not level design or spawn budget**. The smart bot, which holds goal tiers, clears all five (last column; 91-100%, the remainder is spawn-luck on the thin late-game budgets).");

console.log("## 3. Bot comparison, current game settings\n");
const strategies = [["G", { strategy: "greedy" }], ["P", { strategy: "patch" }], ["S", { strategy: "smart" }], ["C", { strategy: "smart", attention: 0.3 }]];
const cache = {}; const R = (n, opts, key) => (cache[`${key}|${n}`] ??= rate(n, opts, TRIALS));
const head3 = ["lvl", "ch", "patches"]; for (const [k] of strategies) head3.push(`${k} base`, `${k} patched`, `${k} diff`);
const rows3 = []; for (let n = 1; n <= TOTAL_LEVELS; n += 1) { const row = [n, chapterOf(n), patchesFor(chapterOf(n) - 1, n, "normal").length]; for (const [k, o] of strategies) { const b = R(n, o, `${k}b`).wins; const p = R(n, { ...o, withPatches: true }, `${k}p`).wins; row.push(pct(b), pct(p), (p - b).toFixed(0)); } rows3.push(row); }
console.log(table(head3, rows3));
const summarize = (key, o, from, to) => { let worst = 0; for (let n = from; n <= to; n += 1) { const d = R(n, { ...o, withPatches: true }, `${key}p`).wins - R(n, o, `${key}b`).wins; worst = Math.min(worst, d); } return worst; };
console.log("\nWorst level gap vs the same bot's own baseline (percentage points):\n");
console.log(table(["bot", "chapters 1-2 (levels 1-12)", "chapters 3-5 (levels 13-30)"], strategies.map(([k, o]) => [k, summarize(k, o, 1, 12).toFixed(0), summarize(k, o, 13, 30).toFixed(0)])));

console.log("\n## 4. Tuning options (NOT applied; evaluated on copies of the patch data)\n");
const inChapters = (from, to) => (def) => chapterOf(def.n) >= from && chapterOf(def.n) <= to;
const scenarios = [
  ["current", {}],
  ["(a1) +1 spawn per patch", { bonusPerPatch: 1 }], ["(a2) +2 spawns per patch", { bonusPerPatch: 2 }], ["(a3) +3 spawns per patch", { bonusPerPatch: 3 }],
  ["(b1) no patches in chapter 1", { patchFilter: (d, p) => (chapterOf(d.n) === 1 ? [] : p) }],
  ["(b2) no patches in ch 1, one patch in ch 2", { patchFilter: (d, p) => (chapterOf(d.n) === 1 ? [] : chapterOf(d.n) === 2 ? p.slice(0, 1) : p) }],
  ["(c1) sweeten optional in ch 1-2", { sweetenRequired: (d) => chapterOf(d.n) > 2 }], ["(c2) sweeten optional in ch 1-3", { sweetenRequired: (d) => chapterOf(d.n) > 3 }],
  ["(d1) fog spread off everywhere", { spreadOff: true }], ["(d2) hp - 1 (min 1) and spread off", { spreadOff: true, patchFilter: (d, p) => p.map((x) => ({ ...x, hp: Math.max(1, x.hp - 1) })) }],
  ["(e) weakness never T1 (min T2)", { patchFilter: (d, p) => p.map((x) => ({ ...x, weakness: Math.max(2, x.weakness) })) }],
  ["(a1+c1) +1 spawn/patch and sweeten optional in ch 1-2", { bonusPerPatch: 1, sweetenRequired: (d) => chapterOf(d.n) > 2 }],
  ["(a2+c1) +2 spawns/patch and sweeten optional in ch 1-2", { bonusPerPatch: 2, sweetenRequired: (d) => chapterOf(d.n) > 2 }],
  ["(e+a2+d2) weakness min T2, +2 spawns/patch, hp-1, spread off", { bonusPerPatch: 2, spreadOff: true, patchFilter: (d, p) => p.map((x) => ({ ...x, weakness: Math.max(2, x.weakness), hp: Math.max(1, x.hp - 1) })) }],
  ["(e+a2+c1+d1) weakness min T2, +2 spawns/patch, sweeten optional ch 1-2, spread off", { bonusPerPatch: 2, spreadOff: true, sweetenRequired: (d) => chapterOf(d.n) > 2, patchFilter: (d, p) => p.map((x) => ({ ...x, weakness: Math.max(2, x.weakness) })) }],
  ["(a2+d2) +2 spawns/patch, hp-1, spread off", { bonusPerPatch: 2, spreadOff: true, patchFilter: (d, p) => p.map((x) => ({ ...x, hp: Math.max(1, x.hp - 1) })) }],
];
const scenRes = {}; for (const [name, sc] of scenarios) for (const [k, o] of strategies) for (let n = 1; n <= TOTAL_LEVELS; n += 1) scenRes[`${name}|${k}|${n}`] = rate(n, { ...o, withPatches: true, scenario: sc }, TRIALS);
const gap = (name, k, from, to) => { let worst = 0, sum = 0, cnt = 0; for (let n = from; n <= to; n += 1) { const d = scenRes[`${name}|${k}|${n}`].wins - R(n, strategies.find(([x]) => x === k)[1], `${k}b`).wins; worst = Math.min(worst, d); if (patchesFor(chapterOf(n) - 1, n, "normal").length) { sum += d; cnt += 1; } } return { worst, mean: cnt ? sum / cnt : 0 }; };
const verdict = (g12, g35) => (g12 >= -10 && g35 >= -20 ? "PASS" : "fail");
console.log("Predicted clear-rate gap vs each bot's own no-patch baseline: **worst level in chapters 1-2 / worst level in chapters 3-5** (pp; target: within 10 in ch 1-2, within 20 later). Verdict per bot.\n");
console.log(table(["option", ...strategies.map(([k]) => `${k}: ch1-2 / ch3-5`), "verdicts G P S C", "sweeten bonus earned (S, optional levels)"], scenarios.map(([name, sc]) => { const cells = strategies.map(([k]) => [gap(name, k, 1, 12).worst, gap(name, k, 13, 30).worst]); const bonus = sc.sweetenRequired ? (() => { let s = 0, c = 0; for (let n = 1; n <= 30; n += 1) { const r = scenRes[`${name}|S|${n}`]; if (r.def.patches !== undefined && patchesFor(chapterOf(n) - 1, n, "normal").length && !sc.sweetenRequired(r.def)) { s += r.bonusPct; c += 1; } } return c ? pct(s / c) : "-"; })() : "-"; return [name, ...cells.map((c) => `${c[0].toFixed(0)} / ${c[1].toFixed(0)}`), cells.map((c) => verdict(c[0], c[1])).join(" "), bonus]; })));
const shown = ["current", "(a2+c1) +2 spawns/patch and sweeten optional in ch 1-2"];
console.log("\n### Per-level predicted clear rate, current vs one combined option (bots P / S / C)\n");
console.log(table(["lvl", "patches", ...shown.flatMap((s) => ["P", "S", "C"].map((k) => `${k} ${s === "current" ? "current" : "a2+c1"}`))], Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1).map((n) => [n, patchesFor(chapterOf(n) - 1, n, "normal").length, ...shown.flatMap((s) => ["P", "S", "C"].map((k) => pct(scenRes[`${s}|${k}|${n}`].wins)))])));
