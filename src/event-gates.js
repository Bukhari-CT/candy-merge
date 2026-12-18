// Pure gates for the random Factory events and the tutorial step, so they can be tested without a DOM.
// While tutorial step 4 is live, fire, robber and monster events must not start.
export const eventsMayRun = ({ screen, modalCount, inQuest, step4 }) => screen === "board" && !modalCount && !inQuest && !step4;
export const fireDue = ({ fireActive, step4, level, now, nextFireAt, warnLeft }) => !fireActive && !step4 && level >= 4 && now >= nextFireAt && warnLeft === 0;
export const robberDue = ({ step4, level, now, nextRobberAt, fireActive, warnLeft }) => level >= 6 && !step4 && now >= nextRobberAt && !fireActive && warnLeft === 0;
// Step 4 may appear only when no popup (order, double-coins, Guide complete) or panel is open or queued.
export const step4MayStart = ({ screen, inQuest, modalCount, queued, popupOpen }) => screen === "board" && !inQuest && !modalCount && !queued && !popupOpen;
