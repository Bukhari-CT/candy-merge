# Sweet Merge Factory — Babylon.js slice

## Run locally

```bash
npm run dev
```

Run `npm install` first. Babylon.js is bundled by Vite (no CDN).

Build for deployment with:

```bash
npm run build
```

The deployable output is `dist/` and is a static site suitable for CrazyGames hosting.

## Included gameplay

- Babylon.js 3D candy factory board with a 5×6 grid.
- Drag to move, swap, and merge matching levels from sugar cube to golden candy trophy.
- Spawn costs, coins, gems, stars, rewarded gift cooldown, order delivery, mute toggle, and local save persistence.
- No idle or offline income: coins come only from player actions (see "No idle income" below).
- First-time guide (`src/guide.js`): new players land straight on the board. An animated hand shows the first merge and a Skip button ends the guide (no reward). Finishing all three steps pays a one-time 1,000 coin reward.
- Existing project assets are referenced from the parent `assets/` directory through Vite’s public-root alias.

## CrazyGames

- `src/sdk.js` wraps SDK v3 (init, loading, gameplay start/stop, rewarded ads, data module) and no-ops without the SDK. Audio mutes during ads and honours the platform mute setting.
- Rewarded ads only pay out on `adFinished`; ad UI is hidden when the SDK is unavailable. Current placements: double order coins, free gems, Coin Boost, daily reward double, double monster rewards, factory fire, robber police, failed Quest continue, Quest merge hint, and the Quest +3-spawns pre-fail offer. There are no other rewarded placements. No real-money purchases or remove-ads (not in the shop).
- Interstitials can follow a Sour Monster victory. Between-level interstitials can appear from Next or Map on a cleared Quest level after at least two clears this session. A shared game limiter requires 90 seconds of session time and 180 seconds between requests; CrazyGames and Playgama pacing still applies. No interstitial is requested on defeat, mid-level, level 1, or a boss level.
- Optional music: drop a licensed mp3 into `src/music/` to enable the Music setting.
- Zip the contents of `dist/` for upload (`index.html` at the zip root). Enable the **Data module / progress save** option on submission.
- Sour-monster event (`src/event.js`): warning banner, pick up to 3 defender candies, 20s tap-and-defend fight, 1-3 stars, rewards, replay on loss. Sweet Shield upgrade is the coin sink; Sugar Rush costs 3 gems.

## Credits and licenses

- Music: "Latin Fiesta" by EchoBrainz, from Pixabay: https://pixabay.com/music/latin-latin-fiesta-637055/ (Pixabay Content License).
- Interface sounds and UI pack: Kenney (CC0).
- Candy icons: "Candy World Icon Pack | 40 Free Game & UI Icons + Grayscale" by Sownddddd, https://sownddddd.itch.io/candy-world-icon-pack-40-free-game-ui-icons-grayscale. The page says it is free for personal and commercial use, attribution optional (credited here anyway), modification allowed, and the original asset files may not be resold or redistributed.
- Font: Fredoka (SIL Open Font License).
- Characters, logo, backdrop and store covers: created by the developer with ChatGPT image generation (AI-generated). Output is used under OpenAI's terms, which assign output rights to the user; keep the prompts and generation dates as a record.

## Playgama build

- `npm run build:playgama` builds to `dist-playgama/`. It uses the Playgama Bridge script instead of the CrazyGames SDK, and adds `playgama-bridge-config.json`.
- The platform is chosen at build time (`__PLATFORM__` in `vite.config.js`). `src/sdk-playgama.js` implements the same interface as the CrazyGames wrapper in `src/sdk.js`: ads, saves, mute, and loading.
- Rewarded ads grant the reward only on the Bridge's `rewarded` state. Interstitials follow the shared limits described above; Bridge/platform pacing also applies.
- Gameplay uses documented Bridge lifecycle messages: `level_started`, `level_paused`, `level_resumed`, and Quest-level `level_completed` / `level_failed` with `world` and `level` parameters.
- Pause events (`PAUSE_STATE_CHANGED`) are not handled yet.
- Test the Bridge on Playgama's own test environment. A local stand-in only checks the game's own flow.

## Welcome guide and reward

- Only brand-new saves get the guide, and they skip the menu and start on the board. Saves that already started before it existed are marked done and never see it.
- Steps (cumulative, so an early delivery still counts): merge two matching sweets, tap Spawn, deliver an order. They show in the goal strip, with an animated hand over the first pair to merge.
- Finishing all three pays **1,000 coins once** (`GUIDE_REWARD` in `src/guide.js`). **Skip** ends the guide without the reward; a skipped guide does not grant that gift later.
- **Reset progress** keeps the "guide done" flag, so resetting does not pay the reward again.
- **Clearing browser data** starts a new local save, so the guide and reward run again.

## Ads on platforms that disable them

Once the platform reports ads as off (for example during CrazyGames Basic Launch, or with an ad blocker) every ad button is hidden (`body.no-ads`), with no "ad failed" message.

## Feature flags and ad behaviour

Flags live in `src/features.js`. Three are **staging-on, production-off** (`import.meta.env.MODE === "staging"`); `npm run build` and `npm run build:playgama` use the production mode, so they are off there:

| Flag | Production | Staging | What it does |
| --- | --- | --- | --- |
| `sourPatch` | off | on | Sour patches on Quest levels (Phase 2) |
| `tutorialStep4` | off | on | First sour patch after the welcome guide (needs `sourPatch`) |
| `bossInput` | off | on | Boss levels 6/12/18/24/30 need player taps |
| `questDoubleReward` | **on** | on | "Double coins (ad)" on the Quest win screen (enabled in production by a separate commit; revert it to switch off) |

Always on (Phase 1): Quest HUD refresh, shared interstitial limiter, Quest Hint, pre-fail offer, local diagnostics (`?debug=1`).

Build a staging bundle: `npx vite build --mode staging` (add `PLATFORM=playgama` for the Playgama adapter). Print the effective flags per mode: `node tools/qa/flags.mjs`.

Ads: interstitials only through the platform SDK; never in the first 90 s of a session, never within 180 s of the previous interstitial, never within 90 s after a completed rewarded ad, never inside a Quest level, and never during tutorial step 4 or a boss fight. Rewards are granted only when the SDK reports a completed ad; failure or closing pays nothing.

## Testing

- `npm run lint`: ESLint (`no-undef`, `no-unused-vars` as warnings); runs before both builds.
- `npm run test:sour-patch`: unit tests (sour-patch rules, tutorial step 4, boss fight, quest double reward, ad limiter timeline).
- `npm run test:e2e`: headless Chrome via `playwright-core` (uses system Chrome; set `PW_CHANNEL` or `CHROME=/path/to/chrome` to change). Builds staging and production and runs the Quest HUD and Quest win screen checks with a mocked SDK.
- `npm run test`: both of the above.
- `npm run report:sour-patch`: report-only bot, clear rate per Quest level with and without patches. `node tools/report-boss-fight.js`: boss HP and tap math.
- Release QA scripts in `tools/qa/`: `flags.mjs`, `static-audit.mjs`, `i18n-audit.mjs`, `sdk-paths.mjs`, `viewports.mjs`. See `RELEASE_NOTES.md`.

Local development:

- `npm run dev` for the Vite dev server; `npm run build` then `npx vite preview` (or any static server on `dist/`) to test the production build.
- `?useLocalSdk=true` runs the CrazyGames SDK in local mode. Local mode is a mock: rewarded ads always "finish" instantly, so it cannot test ad behaviour.

Real ads: only the CrazyGames platform serves real ads. Testing on localhost or a plain static server will not show real ads, so the real-ad checks need the game running on CrazyGames:

1. Upload the zip to the CrazyGames developer dashboard as a draft or test build and open the game on crazygames.com.
2. On mobile and desktop, check that:
   - A rewarded ad (Double coins after an order, Daily reward x2, Coin Boost, factory fire, Quest continue) plays and grants the reward once.
   - Closing or failing the ad (or an ad that is not filled) leaves the game working and the button usable again, with no reward.
   - Audio mutes during the ad and returns after it.
   - Ad-blocker or "ads disabled" states hide the ad buttons.
3. Check that progress survives a page reload (data module) and that the guide does not repeat.

Automated checks used during development (headless Chrome, not in the repo): first-run guide flow, reset behaviour, ad success and failure paths, and layout at phone, tablet, and landscape sizes.

## Modes and story (latest)

## Modes and story (latest)

- **Factory** (endless) and **Sugarvale Quest** (30 levels in 5 chapters, relaxed/normal/hard). Level logic and the Granny Pearl story live in `src/levels.js`; level runs are temporary and never overwrite the Factory save.
- Characters are SVG portraits in `src/characters.js`. Locked/unrestored things use the pack's `Grayscale_Icons`.
- Late game: **Grand Reopening** (prestige at Factory level 12+, Golden Sprinkles: +8% income and -1% spawn cost each) and **Trophies** (9 families x 3 tiers, gem rewards).
- Opening: first 6 spawns are free and the first 5 order payouts are x2.5; level-up and early candy discoveries use a toast, only milestones use a popup.
- **No idle income:** coins come only from actions: merging (small bonus), selling (drag a candy to the Sell button; low tiers sell below cost, high tiers above), orders (1.5x list value), monsters, quests. Spawn is free when broke with <3 candies, so nothing soft-locks.
- **Optional ad moments** (always with a non-ad alternative, never on the live board): factory fire (watch ad / pay 3 gems / tap flames), double order coins, continue a failed Quest level (+5 spawns), daily reward x2, Coin Boost x2 (Shop), double monster rewards.

## GameMonetize build

`GAMEMONETIZE_GAME_ID=<id from your dashboard> npm run zip:gamemonetize` builds `dist-gamemonetize/` and zips it (`sweet-merge-factory-gamemonetize.zip`, `index.html` at the root). The build contains only the GameMonetize SDK (`src/sdk-gamemonetize.js`, injected at runtime), no CrazyGames or Playgama code path. The GameMonetize SDK has interstitial ads only (`sdk.showBanner`), so all rewarded buttons are hidden in this build and progress is saved in `localStorage`. Interstitials still go through the shared limiter (90 s into the session, 180 s apart, never inside a level). QA: `node tools/qa/gamemonetize-check.mjs`.
