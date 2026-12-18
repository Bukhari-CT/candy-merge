# Release notes: release-rc

## In the production build
- Quest HUD that refreshes while playing, Quest Hint, pre-fail offer ("+3 spawns (ad)" with 2 spawns left).
- Shared interstitial limiter (90 s session delay, 180 s spacing, 90 s after a completed rewarded ad, none inside a level).
- Local diagnostics (`?debug=1`, "Copy diagnostics").
- Fixes: `goalMet` import (ReferenceError in the Quest HUD), "Next level" on the win screen now opens the next level intro.
- Fix: the game hung on the loading screen when `localStorage` throws (blocked/sandboxed iframes); `loadState` now tolerates it.
- Both builds: CrazyGames (`npm run build`) and Playgama (`npm run build:playgama`).

## Flagged off in production (on in staging)
`sourPatch`, `tutorialStep4`, `bossInput`. `questDoubleReward` is ON in production (its own commit, "enable questDoubleReward in production"; `git revert` it to switch off).

## Enabling a flag in staging
`npx vite build --mode staging` (add `PLATFORM=playgama` for Playgama) turns on all four together. To test one flag alone, change its line in `src/features.js` to `true` locally; do not commit that. `node tools/qa/flags.mjs` prints the result for both modes.
To turn a flag on in production later, change its line from `import.meta.env?.MODE === "staging"` to `true`, rebuild, and re-run `npm test` plus `node tools/qa/sdk-paths.mjs`.

## Rollback plan
- Nothing changes the save format, so rolling back needs no migration: redeploy the previous zip (`submission/*.zip`, or `main` / `playgama` branches) and saves keep working.
- A flagged feature that misbehaves after being enabled: set that flag back to `false`, rebuild and redeploy. The flags are independent apart from `tutorialStep4` needing `sourPatch`.
- Boss fights and sour patches are never saved (`levelRun` and the tutorial patch are session-only), so turning them off cannot strand a player mid-fight.
