// First-time welcome guide: three steps, then a one-time 1,000 coin gift.
// Steps are cumulative counters, so a step already met (e.g. an early delivery) counts as done.
import { state, persist } from "./state.js";
import { t } from "./i18n.js";
import { track } from "./telemetry.js";

export const GUIDE_REWARD = 1000;
export const GUIDE_STEPS = [
  { key: "guideMerge", met: () => state.stats.merges >= 1 },
  { key: "guideSpawn", met: () => state.spawns >= 1 },
  { key: "guideDeliver", met: () => state.stats.delivered >= 1 },
];

export const guideActive = () => Boolean(state.guide && !state.guide.done);

// Text for the goal strip while the guide runs, or null when it is off.
export function guideText() {
  if (!guideActive() || state.guide.step >= GUIDE_STEPS.length) return null;
  return t(GUIDE_STEPS[state.guide.step].key);
}

// Moves the guide forward; returns the reward once, on the call that finishes it.
export function advanceGuide() {
  const g = state.guide;
  if (!guideActive()) return null;
  const before = g.step;
  while (g.step < GUIDE_STEPS.length && GUIDE_STEPS[g.step].met()) g.step += 1;
  if (g.step !== before) { persist(); for (let step = before + 1; step <= g.step; step += 1) track(`tutorial_step_${step}`); }
  if (g.step < GUIDE_STEPS.length) return null;
  g.done = true; state.coins += GUIDE_REWARD; persist();
  return { coins: GUIDE_REWARD };
}
