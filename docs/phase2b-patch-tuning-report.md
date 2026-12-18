# Phase 2b: sour patch diagnosis and tuning options (report only)

Trials per cell: 200. Spawn model as in the game (80% T1, 20% T2). "Normal" difficulty. Bots: **G** greedy (the Phase 2 bot), **P** patch-aware greedy (merges the weakness tier next to a patch first, then any merge next to a patch, otherwise greedy), **S** smart (P plus: never merges a pair that would drop a needed goal tier below its quantity), **C** casual (S, but only looks for a patch-adjacent merge 30% of turns).

## 1. Why the greedy bot fails on patched levels

| lvl | patches (weakness) | merge goal | start items / free cells | avg spawns used / budget | G clear | failure reasons | at failure: merge goal met / sweeten met | merge goal ever met | units needed vs supplied | avg blocked cells (patch+fog) | weakness producible by a merge? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 1x hp2 (T2) | 2x T2 | 1 / 13 | 8.0 / 8 | 0% | spawns_exhausted 100% | 0% / 7% | 100% | 4 vs 14 (3.40x) | 1.0 | yes |
| 3 | 1x hp2 (T1) | 1x T3 + 2x T1 | 1 / 13 | 8.0 / 8 | 6% | spawns_exhausted 95% | 0% / 19% | 99% | 6 vs 14 (2.27x) | 1.0 | **NO: T1 is never a merge result** |
| 4 | 1x hp2 (T1) | 2x T2 + 1x T1 | 2 / 12 | 8.0 / 8 | 6% | spawns_exhausted 95% | 0% / 74% | 24% | 5 vs 15 (2.92x) | 1.0 | **NO: T1 is never a merge result** |
| 5 | 1x hp2 (T3) | 1x T4 + 1x T3 | 3 / 11 | 6.8 / 8 | 100% | - | - | - | 12 vs 14 (1.13x) | 1.0 | yes |
| 7 | 1x hp2 (T4) | 1x T4 | 2 / 12 | 8.0 / 8 | 0% | spawns_exhausted 100% | 54% / 0% | 100% | 8 vs 16 (1.95x) | 1.0 | yes |
| 8 | 1x hp2 (T3) | 2x T3 | 2 / 12 | 8.0 / 8 | 0% | spawns_exhausted 100% | 0% / 0% | 100% | 8 vs 13 (1.57x) | 1.0 | yes |
| 9 | 2x hp2/2 (T2) | 1x T4 + 2x T2 | 1 / 12 | 8.0 / 8 | 0% | spawns_exhausted 100% | 0% / 6% | 100% | 12 vs 14 (1.13x) | 2.0 | yes |
| 10 | 1x hp2 (T2) | 2x T3 + 1x T2 | 2 / 12 | 8.0 / 8 | 0% | spawns_exhausted 100% | 0% / 96% | 0% | 10 vs 14 (1.36x) | 1.0 | yes |
| 11 | 1x hp2 (T3) | 1x T4 + 1x T3 | 2 / 12 | 8.0 / 8 | 0% | spawns_exhausted 100% | 96% / 0% | 100% | 12 vs 14 (1.13x) | 1.0 | yes |
| 13 | 2x hp3/3 (T5) | 1x T5 | 1 / 17 | 10.9 / 12 | 63% | spawns_exhausted 37% | 100% / 0% | 100% | 16 vs 18 (1.15x) | 2.0 | yes |
| 14 | 2x hp2/2 (T4) | 2x T4 | 3 / 15 | 12.0 / 12 | 0% | spawns_exhausted 100% | 0% / 0% | 100% | 16 vs 18 (1.15x) | 2.0 | yes |
| 15 | 2x hp2/3 (T3) | 1x T5 + 2x T3 | 1 / 17 | 19.0 / 19 | 0% | spawns_exhausted 100% | 0% / 0% | 98% | 24 vs 27 (1.12x) | 2.0 | yes |
| 16 | 2x hp3/3 (T3) | 2x T4 + 1x T3 | 1 / 17 | 15.0 / 15 | 0% | spawns_exhausted 100% | 0% / 0% | 0% | 20 vs 22 (1.10x) | 2.0 | yes |
| 17 | 2x hp2/2 (T4) | 1x T5 + 1x T4 | 2 / 16 | 18.0 / 18 | 0% | spawns_exhausted 100% | 97% / 0% | 97% | 24 vs 27 (1.11x) | 2.0 | yes |
| 19 | 2x hp2/3 (T5) | 1x T5 | 2 / 16 | 11.0 / 11 | 0% | spawns_exhausted 100% | 100% / 0% | 100% | 16 vs 18 (1.14x) | 2.0 | yes |
| 20 | 2x hp2/3 (T5) | 2x T5 | 1 / 17 | 23.4 / 26 | 97% | spawns_exhausted 4% | 0% / 29% | 71% | 32 vs 35 (1.10x) | 2.5 | yes |
| 21 | 2x hp2/2 (T4) | 1x T6 + 2x T4 | 6 / 12 | 37.0 / 37 | 0% | spawns_exhausted 100% | 0% / 0% | 98% | 48 vs 52 (1.09x) | 5.0 | yes |
| 22 | 2x hp2/3 (T4) | 2x T5 + 1x T4 | 2 / 16 | 31.0 / 31 | 0% | spawns_exhausted 100% | 0% / 70% | 0% | 40 vs 43 (1.08x) | 2.3 | yes |
| 23 | 2x hp2/2 (T5) | 1x T6 + 1x T5 | 5 / 13 | 36.5 / 37 | 16% | spawns_exhausted 85% | 93% / 0% | 93% | 48 vs 51 (1.07x) | 4.5 | yes |
| 25 | 2x hp3/2 (T6) | 1x T6 | 2 / 21 | 24.9 / 25 | 3% | spawns_exhausted 97% | 90% / 0% | 90% | 32 vs 34 (1.06x) | 2.6 | yes |
| 26 | 2x hp3/3 (T5) | 2x T5 | 1 / 22 | 25.0 / 25 | 0% | spawns_exhausted 100% | 0% / 0% | 91% | 32 vs 34 (1.06x) | 5.0 | yes |
| 27 | 2x hp3/3 (T5) | 1x T7 + 2x T5 | 7 / 16 | 72.0 / 72 | 0% | spawns_exhausted 100% | 0% / 0% | 96% | 96 vs 100 (1.05x) | 8.0 | yes |
| 28 | 2x hp2/2 (T5) | 2x T6 + 1x T5 | 5 / 18 | 59.0 / 59 | 0% | spawns_exhausted 100% | 0% / 0% | 0% | 80 vs 83 (1.03x) | 5.0 | yes |
| 29 | 2x hp2/2 (T6) | 1x T7 + 1x T6 | 6 / 17 | 68.0 / 68 | 0% | spawns_exhausted 100% | 82% / 0% | 82% | 96 vs 99 (1.03x) | 2.0 | yes |

Reading (from the columns above):
- Every failure is `spawns_exhausted`; `board_full` never happens. Patches and fog take only 1-2 cells on chapters 1-3 and 2-8 on chapters 4-5 (the 'avg blocked cells' column), so blocked or full boards are **not** the cause.
- The sweeten goal is the cause. A patch only takes damage from a merge **next to it** (1 damage, 2 if the result is the weakness tier). The greedy bot merges the first pair it finds wherever it is, so patches are almost never hit: the 'sweeten met' figure at failure is 0% on most levels.
- On many levels the greedy bot ALSO loses its merge goal (the 'merge goal met' figure is 0% there): greedy merges the goal items away, exactly the baseline limitation explained in section 2. So the table mixes two bot flaws; the patched table is not a measure of how hard the patches are for a person.
- Spawn budget: the bot spends the whole budget on every failed run (avg used = budget). The units supplied are only 1.03x-1.15x of the units needed from chapter 3 on, so the budget has little slack by design: levels 29 and 30 are cleared only 79-81% of the time by even the perfect bot with no patches.
- **Weakness tier finding (real defect candidate, not a bot artefact):** on levels 3 and 4 the weakness tier is T1 (the lowest goal tier). A merge result is never T1 (results start at T2), so the weakness bonus (2 damage) can never trigger there; those patches need 2 ordinary adjacent merges. Everywhere else the weakness tier is T2 or higher and is produced many times on the way to the goal (each goal item of tier T needs at least 2^(T - weakness) weakness merges).

## 2. Baseline failures with NO patches (greedy bot)

| lvl | pattern | goal | spawn budget | units needed vs supplied | G clear | G failure reasons | goal ever met before failing | failed with a tier above the goal on the board | S (smart) clear |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | idx 3 | 2x T2 + 1x T1 | 8 | 5 vs 15 (2.92x) | 28% | spawns_exhausted 72% | 0% | 100% | 100% |
| 10 | idx 3 | 2x T3 + 1x T2 | 8 | 10 vs 14 (1.36x) | 0% | spawns_exhausted 100% | 0% | 100% | 100% |
| 16 | idx 3 | 2x T4 + 1x T3 | 15 | 20 vs 22 (1.10x) | 0% | spawns_exhausted 100% | 0% | 100% | 97% |
| 22 | idx 3 | 2x T5 + 1x T4 | 31 | 40 vs 43 (1.08x) | 0% | spawns_exhausted 100% | 0% | 100% | 97% |
| 28 | idx 3 | 2x T6 + 1x T5 | 59 | 80 vs 83 (1.03x) | 0% | spawns_exhausted 100% | 0% | 100% | 87% |

Reading: levels 4, 10, 16, 22 and 28 are all chapter-position 4 and use the goal pattern `2x (top-1) + 1x (top-2)`. A greedy bot merges every pair, so the moment it holds two (top-1) items it merges them into a `top` item and the goal cannot be held: every failed run ends with a tier above the goal on the board and the goal was never met (columns 8-9). Level 4 only wins 27% because its budget (2.9x the units needed) lets random spawns occasionally leave the goal tiers unmerged. The units supplied are enough on all five (column 5), so this is a **bot limitation, not level design or spawn budget**. The smart bot, which holds goal tiers, clears all five (last column; 91-100%, the remainder is spawn-luck on the thin late-game budgets).
## 3. Bot comparison, current game settings

| lvl | ch | patches | G base | G patched | G diff | P base | P patched | P diff | S base | S patched | S diff | C base | C patched | C diff |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 2 | 1 | 1 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 93% | -8 |
| 3 | 1 | 1 | 99% | 6% | -94 | 99% | 33% | -67 | 100% | 100% | 0 | 100% | 52% | -48 |
| 4 | 1 | 1 | 28% | 6% | -23 | 28% | 16% | -12 | 100% | 100% | 0 | 100% | 83% | -17 |
| 5 | 1 | 1 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 6 | 1 | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 7 | 2 | 1 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 81% | -19 |
| 8 | 2 | 1 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 88% | -13 |
| 9 | 2 | 2 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 63% | -38 |
| 10 | 2 | 1 | 0% | 0% | 0 | 0% | 0% | 0 | 100% | 100% | 0 | 100% | 99% | -2 |
| 11 | 2 | 1 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 90% | -10 |
| 12 | 2 | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 13 | 3 | 2 | 100% | 63% | -37 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 89% | -12 |
| 14 | 3 | 2 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 91% | -10 |
| 15 | 3 | 2 | 98% | 0% | -98 | 98% | 98% | 0 | 98% | 98% | 0 | 98% | 84% | -14 |
| 16 | 3 | 2 | 0% | 0% | 0 | 0% | 0% | 0 | 97% | 97% | 0 | 97% | 51% | -46 |
| 17 | 3 | 2 | 97% | 0% | -97 | 97% | 97% | 0 | 97% | 97% | 0 | 97% | 96% | -1 |
| 18 | 3 | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 19 | 4 | 2 | 100% | 0% | -100 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 92% | -9 |
| 20 | 4 | 2 | 99% | 97% | -3 | 99% | 99% | 0 | 99% | 99% | 0 | 99% | 99% | -1 |
| 21 | 4 | 2 | 98% | 0% | -98 | 98% | 98% | 0 | 98% | 98% | 0 | 98% | 98% | 0 |
| 22 | 4 | 2 | 0% | 0% | 0 | 0% | 0% | 0 | 97% | 97% | 0 | 97% | 97% | 0 |
| 23 | 4 | 2 | 95% | 16% | -79 | 95% | 95% | 0 | 95% | 95% | 0 | 95% | 95% | 0 |
| 24 | 4 | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 | 100% | 100% | 0 |
| 25 | 5 | 2 | 91% | 3% | -88 | 91% | 91% | 0 | 91% | 91% | 0 | 91% | 83% | -8 |
| 26 | 5 | 2 | 91% | 0% | -91 | 91% | 91% | 0 | 91% | 91% | 0 | 91% | 77% | -14 |
| 27 | 5 | 2 | 96% | 0% | -96 | 96% | 96% | 0 | 96% | 96% | 0 | 96% | 96% | 0 |
| 28 | 5 | 2 | 0% | 0% | 0 | 0% | 0% | 0 | 87% | 87% | 0 | 87% | 87% | 0 |
| 29 | 5 | 2 | 82% | 0% | -82 | 82% | 82% | 0 | 82% | 82% | 0 | 82% | 82% | 0 |
| 30 | 5 | 0 | 75% | 75% | 0 | 75% | 75% | 0 | 75% | 75% | 0 | 75% | 75% | 0 |

Worst level gap vs the same bot's own baseline (percentage points):

| bot | chapters 1-2 (levels 1-12) | chapters 3-5 (levels 13-30) |
| --- | --- | --- |
| G | -100 | -100 |
| P | -67 | 0 |
| S | 0 | 0 |
| C | -48 | -46 |

## 4. Tuning options (NOT applied; evaluated on copies of the patch data)

Predicted clear-rate gap vs each bot's own no-patch baseline: **worst level in chapters 1-2 / worst level in chapters 3-5** (pp; target: within 10 in ch 1-2, within 20 later). Verdict per bot.

| option | G: ch1-2 / ch3-5 | P: ch1-2 / ch3-5 | S: ch1-2 / ch3-5 | C: ch1-2 / ch3-5 | verdicts G P S C | sweeten bonus earned (S, optional levels) |
| --- | --- | --- | --- | --- | --- | --- |
| current | -100 / -100 | -67 / 0 | 0 / 0 | -48 / -46 | fail fail PASS fail | - |
| (a1) +1 spawn per patch | -100 / -100 | -32 / 0 | 0 / 0 | -32 / -33 | fail fail PASS fail | - |
| (a2) +2 spawns per patch | -100 / -100 | -13 / 0 | 0 / 0 | -23 / -26 | fail fail PASS fail | - |
| (a3) +3 spawns per patch | -100 / -100 | -9 / 0 | 0 / 0 | -16 / -16 | fail PASS PASS fail | - |
| (b1) no patches in chapter 1 | -100 / -100 | 0 / 0 | 0 / 0 | -38 / -46 | fail PASS PASS fail | - |
| (b2) no patches in ch 1, one patch in ch 2 | -100 / -100 | 0 / 0 | 0 / 0 | -27 / -46 | fail PASS PASS fail | - |
| (c1) sweeten optional in ch 1-2 | 0 / -100 | 0 / 0 | 0 / 0 | 0 / -46 | fail PASS PASS fail | 83% |
| (c2) sweeten optional in ch 1-3 | 0 / -100 | 0 / 0 | 0 / 0 | 0 / -14 | fail PASS PASS PASS | 88% |
| (d1) fog spread off everywhere | -100 / -100 | -67 / 0 | 0 / 0 | -48 / -46 | fail fail PASS fail | - |
| (d2) hp - 1 (min 1) and spread off | -100 / -100 | -31 / 0 | 0 / 0 | -19 / -28 | fail fail PASS fail | - |
| (e) weakness never T1 (min T2) | -100 / -100 | -31 / 0 | 0 / 0 | -38 / -46 | fail fail PASS fail | - |
| (a1+c1) +1 spawn/patch and sweeten optional in ch 1-2 | 0 / -100 | 0 / 0 | 0 / 0 | 0 / -33 | fail PASS PASS fail | 83% |
| (a2+c1) +2 spawns/patch and sweeten optional in ch 1-2 | 0 / -100 | 0 / 0 | 0 / 0 | 0 / -26 | fail PASS PASS fail | 83% |
| (e+a2+d2) weakness min T2, +2 spawns/patch, hp-1, spread off | -100 / -100 | -5 / 0 | 0 / 0 | -8 / -11 | fail PASS PASS PASS | - |
| (e+a2+c1+d1) weakness min T2, +2 spawns/patch, sweeten optional ch 1-2, spread off | 0 / -100 | 0 / 0 | 0 / 0 | 0 / -26 | fail PASS PASS fail | 87% |
| (a2+d2) +2 spawns/patch, hp-1, spread off | -100 / -100 | -5 / 0 | 0 / 0 | -8 / -11 | fail PASS PASS PASS | - |

### Per-level predicted clear rate, current vs one combined option (bots P / S / C)

| lvl | patches | P current | S current | C current | P a2+c1 | S a2+c1 | C a2+c1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 100% | 100% | 100% | 100% | 100% | 100% |
| 2 | 1 | 100% | 100% | 93% | 100% | 100% | 100% |
| 3 | 1 | 33% | 100% | 52% | 99% | 100% | 100% |
| 4 | 1 | 16% | 100% | 83% | 36% | 100% | 100% |
| 5 | 1 | 100% | 100% | 100% | 100% | 100% | 100% |
| 6 | 0 | 100% | 100% | 100% | 100% | 100% | 100% |
| 7 | 1 | 100% | 100% | 81% | 100% | 100% | 100% |
| 8 | 1 | 100% | 100% | 88% | 100% | 100% | 100% |
| 9 | 2 | 100% | 100% | 63% | 100% | 100% | 100% |
| 10 | 1 | 0% | 100% | 99% | 0% | 100% | 100% |
| 11 | 1 | 100% | 100% | 90% | 100% | 100% | 100% |
| 12 | 0 | 100% | 100% | 100% | 100% | 100% | 100% |
| 13 | 2 | 100% | 100% | 89% | 100% | 100% | 95% |
| 14 | 2 | 100% | 100% | 91% | 100% | 100% | 98% |
| 15 | 2 | 98% | 98% | 84% | 100% | 100% | 93% |
| 16 | 2 | 0% | 97% | 51% | 0% | 100% | 71% |
| 17 | 2 | 97% | 97% | 96% | 100% | 100% | 100% |
| 18 | 0 | 100% | 100% | 100% | 100% | 100% | 100% |
| 19 | 2 | 100% | 100% | 92% | 100% | 100% | 95% |
| 20 | 2 | 99% | 99% | 99% | 100% | 100% | 100% |
| 21 | 2 | 98% | 98% | 98% | 100% | 100% | 100% |
| 22 | 2 | 0% | 97% | 97% | 0% | 100% | 100% |
| 23 | 2 | 95% | 95% | 95% | 100% | 100% | 100% |
| 24 | 0 | 100% | 100% | 100% | 100% | 100% | 100% |
| 25 | 2 | 91% | 91% | 83% | 100% | 100% | 97% |
| 26 | 2 | 91% | 91% | 77% | 100% | 100% | 84% |
| 27 | 2 | 96% | 96% | 96% | 100% | 100% | 100% |
| 28 | 2 | 0% | 87% | 87% | 0% | 100% | 100% |
| 29 | 2 | 82% | 82% | 82% | 100% | 100% | 100% |
| 30 | 0 | 75% | 75% | 75% | 75% | 75% | 75% |
