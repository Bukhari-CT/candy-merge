# Sweet Merge Factory — Platform Research & Audit

**Prepared:** 17 December 2026  
**Purpose:** Provide Claude with current market examples, the CrazyGames rejection context, local implementation findings, and known Playgama data limits.

## Executive summary

- CrazyGames' feedback is an editorial originality concern: the game appears close to existing titles, and they are prioritizing more differentiated experiences. Their official guidelines call for originality and a game that is not easily confused with another; their merge category already has a large range of familiar merge loops.
- The closest market overlaps are unusually direct: **Merge the Balls: Candy Factory** on Playgama shares both candy and factory framing, **Merge and Harvest** on GameDistribution shares merges, customer orders, coins, and unlockable space, and **From Garden to Orbit** on Playgama shares neighbor orders and restoration through merging.
- Sweet Merge Factory does have additional systems: fixed-grid merge play, a town restoration meta-loop, a 30-level story quest, and short monster defense battles. The key question for a reviewer is whether these make the first minutes feel different, or arrive after the familiar merge-and-orders loop is already established.
- Playgama's connected console reports the game as **ACTIVE**, **VISIBLE**, and **contentCheck PASSED**. The latest telemetry period contains 119 unique users and 127 sessions. It does not contain device breakdowns, and its session-duration aggregates are zero, so it cannot explain the mobile/desktop split or independently validate average play time.
- Ads are implemented as optional rewarded placements plus an interstitial after the monster-result screen closes. This interstitial is not present in the Playgama build according to the README, but source code does call the Bridge interstitial method and Playgama telemetry records two interstitial opens and closes. That discrepancy merits checking against the current published build.

## Platform market scan

The items below are current catalog examples or close genre comparables. “New” labels and ordering vary by storefront and can change; the links go to the live catalog pages. This is a qualitative comparison, not a sales or player-count ranking.

| Platform | Game | Relevant loop / presentation | What it means for Sweet Merge Factory |
|---|---|---|---|
| CrazyGames | [Critters Merge: Tower Defense](https://www.crazygames.com/game/critters-merge) (released Nov 2026) | Merge identical critters, then place them by a road to defend against waves and bosses. | A familiar merge action is paired with a distinct tactical purpose: placement and active defense. |
| CrazyGames | [Merge Academy](https://www.crazygames.com/game/merge-academy) | Merge items to make magic crystals, fulfill students’ requests, and explore a magical map. | Shows how characters and a setting can distinguish the merge progression, but also overlaps with requests and map progression. |
| CrazyGames | [Jelly Merge: Upgrade & Sell](https://www.crazygames.com/game/jelly-merge-upgrade-sell) (released Mar 2026) | Drop/merge jellies in a jar, manage capacity, sell the result, and upgrade stats. | Same broad candy-like merge appeal; its container physics and fill/sell cycle give the core loop a clear visual identity. |
| Playgama | [Merge the Balls: Candy Factory](https://playgama.com/game/merge-the-balls-candy-factory) | Drop matching candies into a container, chain merges, and avoid crossing a danger line. | Direct theme overlap: candy + factory + merging. Its survival/stack-height rule is a distinct core challenge. |
| Playgama | [From Garden to Orbit](https://playgama.com/game/from-garden-to-orbit) (released Oct 2026; tagged New) | Merge products, fulfill neighbors’ orders, restore businesses, expand a map, and build toward a rocket launch. | Very close meta-loop overlap: orders, rebuilding locations, cozy setting, and a long-term narrative goal. The multiple business eras and rocket payoff are its differentiator. |
| Playgama | [Merge Factory Idle](https://playgama.com/game/merge-factory-idle) | Merge elemental generators, use placement patterns/abilities, automate production, and prestige. | “Factory + merge” is already represented; its elemental combinations, grid synergies, and automation form its hook. |
| GameDistribution | [Merge and Harvest](https://gamedistribution.com/games/merge-and-harvest/) (published Oct 2026) | Merge produce, fulfill customer orders, earn coins, unlock board space and production stations. | Close mechanic/economy overlap with Sweet Merge Factory’s merge/orders/coins/unlock loop. The farm-market setting and production stations are its theme. |
| GameDistribution | [Macaron Sort](https://html5.gamedistribution.com/) | A current catalog example in the matching/sort family (catalog listing). | Candy visuals alone do not create a unique hook in a crowded casual puzzle shelf. |
| Poki | [Critters Evolution](https://poki.com/en/new) (listed on current New Games page) | Evolution/merge-themed creature progression. | The current New page includes more than one evolution/merge title, so a merge label by itself is not a strong differentiator. |
| Poki | [Cafe Merge](https://poki.com/en/new) (listed on current New Games page) | Combines merging with a café context. | Adds to the number of cozy food/service-themed merge concepts. |
| Poki | [Emoji Factory](https://poki.com/en/new) (listed on current New Games page) | Factory-themed casual puzzle/merge presentation. | “Factory” is also a broad, reusable theme; the unique mechanic needs to read immediately. |

**Catalog references:** [CrazyGames New](https://www.crazygames.com/new), [CrazyGames Merge category](https://www.crazygames.com/t/merge), [Playgama New](https://playgama.com/), [Poki New Games](https://poki.com/en/new), [GameDistribution Games](https://gamedistribution.com/games/). Playgama and GameDistribution expose catalog/game listings rather than a consistently accessible, timestamped editorial “new release” page in this scan; the cited comparison titles are their live game pages.

## CrazyGames rejection diagnosis

### What the platform said

The decision supplied by the developer says the concept is “quite close to existing titles” and that CrazyGames is prioritizing “more differentiated experiences.” Treat that as the primary diagnosis. It is not evidence of a technical failure.

### What official requirements say

CrazyGames’ [Gameplay requirements](https://docs.crazygames.com/requirements/gameplay/) state that names, assets, and overall content should exhibit originality. Its [Quality Guidelines](https://docs.crazygames.com/requirements/quality/) say the game should not be easily confused with another and recommend a clear, interesting story, responsive mechanics, fast onboarding, and low repetition. Its [FAQ](https://docs.crazygames.com/faq/) says initial QA may reject unoriginal content such as clones or asset flips and that the first few minutes matter heavily.

### Working diagnosis

The premise “merge matching sweets → serve customer orders → earn currency → restore town/factory” is legible and coherent, but multiple published games use close combinations of these pieces. The existing differentiators—town rebuilding, a grandmother’s story, quests, and Sour Monster battles—need to be visible and playable early enough to change the first impression. More levels, currencies, characters, or store screens alone would add scope without necessarily changing the core identity.

For a resubmission, the strongest direction is to make one existing special mechanic the signature loop and lead with it in the first minute. For example, make the Sour Monster defense depend on arranging merged candies into tactical defenders, and let the player’s merge choices visibly shape the battle and the restored town. This is a design hypothesis to test, not a guarantee of acceptance.

## Playgama status and available data

### Connected console status (17 Dec 2026)

- Game: **Sweet Merge Factory** (`cmxjlww1g052ilk0hf3rnmuba`)
- Qualification site: **ACTIVE**, discovery **VISIBLE**
- Content check: **PASSED**
- Published revision archive: `cmxkvonqb1naula0h0w2hggsj`
- Site: [Playgama game page](https://playgama.ai/play/ms3yjlum72mxcq)

The qualification values provided by the developer’s dashboard remain the authoritative current target progress: 23/100 qualifying plays, 4:49/5:30 average play time, 0.26/0.50 ad shows per play.

### Telemetry returned by the Playgama console

Period: 17 Nov–17 Dec 2026 inclusive. The console snapshot was generated at 08:43 UTC on 17 Dec.

- 1,007 events, 127 unique sessions, 119 unique users.
- 175 `core_session_end` events across 122 sessions / 114 users.
- 34 `gameplay_30s` sessions and 21 `gameplay_60s` sessions.
- Ads: 7 rewarded-open events, 6 rewarded-close and rewarded-completion events; 2 interstitial-open and 2 interstitial-close events.
- The `core_session_end` event has no payload fields. The overview reports zero for its aggregated session-count/duration fields despite the session-end events. Therefore this telemetry cannot supply a reliable session-duration distribution or a mobile-vs-desktop split.

These telemetry counts are not the same measure as “qualifying plays” on the dashboard. Do not divide or compare them as if they shared a definition. Device split and detailed drop-off require a separate dashboard export or event instrumentation carrying platform/device dimensions.

## Local project audit

### Current game structure from source and README

- Babylon.js 3D candy board, 5×6 cells; drag, move, swap, merge candy tiers.
- Factory endless mode and a 30-level Sugarvale Quest across five chapters.
- Customer orders, upgrades, daily quests/rewards, town restoration, trophies, prestige, and defensive Sour Monster events.
- First-time users are guided directly onto the board; the guide teaches merge, spawn, and order delivery.

### Ad placement inventory

All listed placements are voluntary rewarded ads, with a non-ad route or no required progression gate:

| Placement | Trigger | Reward / effect |
|---|---|---|
| Double order payout | Player presses the ad button on a completed order | Adds another order payout. |
| Daily reward multiplier | Player presses the x2 option on the daily-reward screen | Doubles the claim. |
| Coin Boost | Player chooses the ad option in Shop/boost entry point | Starts a timed x2 coin boost. |
| Factory fire | Player chooses the ad option in the fire popup | Extinguishes the fire and grants gems. Alternatives: pay gems or tap flames. |
| Monster reward multiplier | Player chooses the ad option on the monster result screen | Doubles the reward. |
| Quest continue | Player chooses the ad continue option after a failed level | Adds five spawns and resumes the run. |

An interstitial is requested when the player closes a Sour Monster result screen (win or loss). The CrazyGames SDK wrapper enforces a four-minute local cooldown and uses the `midgame` ad request. The Playgama wrapper calls `Bridge.advertisement.showInterstitial()` if supported. The README currently says “Interstitial (midgame) ads are not used in this build,” but source code and Playgama telemetry show the call is active. Confirm the intended behavior and the archive currently live before changing anything.

Source references: [src/sdk.js](src/sdk.js), [src/sdk-playgama.js](src/sdk-playgama.js), [src/ui.js](src/ui.js), [README.md](README.md).

### Walkthrough video

Created `submission/video/sweet-merge-factory-walkthrough.mp4` (77.97 seconds, 1280×720, H.264). It includes screenshots from the running game showing the factory menu, Quest map/story/goal/board/result, a nearly full board, Upgrades, and Shop. The Quest level was played to its clear screen.

This is an edited screen walkthrough assembled from captured game screens, not one continuous screen recording. The nearly full board was staged in a local test save for the shot; that save was restored afterward. If Claude specifically needs proof of uninterrupted live play or natural pacing, record a continuous 60–90 second capture with a visible cursor/touch indicator instead. Existing store screenshots remain under `submission/screenshots/`.

### Sour Monster battle clip

Created `submission/video/sour-monster-battle-walkthrough.mp4` (29.97 seconds, 1280×720, H.264). It shows the warning, defender selection, battle start, mid-fight HP/damage, and victory/reward screen. The battle itself ran in the local game; the clip is assembled from sequential screenshots rather than an uninterrupted screen recording. It uses a local test save with a prepared high-level board; the baseline save was restored after capture.

## Questions for Claude to answer

1. Which overlap in the competitor scan is most likely to drive the CrazyGames “too close” reaction?
2. Which existing Sweet Merge Factory feature has the strongest potential to become its central differentiator?
3. What is the smallest first-minute gameplay change that makes that differentiator unmistakable?
4. Does the current order/restore/monster story feel connected to moment-to-moment decisions, or mainly like meta-progression?
5. Based on the 60–90 second clip (to be supplied separately), where do pacing, board clarity, quest goals, or shop presentation lose attention?
6. Which additional Playgama events should be recorded to measure mobile/desktop, first-minute drop-off, and ad opportunities without pushing forced ads?

## Sources

- [CrazyGames New games](https://www.crazygames.com/new)
- [CrazyGames Merge games](https://www.crazygames.com/t/merge)
- [CrazyGames official gameplay requirements](https://docs.crazygames.com/requirements/gameplay/)
- [CrazyGames official quality guidelines](https://docs.crazygames.com/requirements/quality/)
- [CrazyGames official FAQ](https://docs.crazygames.com/faq/)
- [Playgama catalog](https://playgama.com/)
- [Poki New Games](https://poki.com/en/new)
- [GameDistribution game catalog](https://gamedistribution.com/games/)
- Direct competitor pages linked in the market scan above.
