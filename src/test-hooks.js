// Test-only hooks. Loaded from main.js only when the build mode is "staging" or "test"; production bundles do not contain this file.
import { state } from "./state.js";
import { checkLevel } from "./actions.js";

window.__sm = {
  // Puts the running Quest level into a lost state: no spawns left and no mergeable pair, goal not met.
  forceDefeat() {
    const run = state.levelRun; if (!run) return false;
    run.spawnsLeft = 0; state.board.fill(0); state.board[0] = 1; state.board[1] = 2;
    checkLevel(); return true;
  },
};
