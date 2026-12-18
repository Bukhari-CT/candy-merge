import { audio } from "./audio.js";
import { track, trackOnce, elapsedSeconds } from "./telemetry.js";
import { FEATURES } from "./features.js";
import { isSourBlocked, resolveAdjacentPatches, spreadFogOnSpawn } from "./sour-patch-rules.js";
import { bossEnabled, enterBossPending, levelOutcome, resetBoss, winBoss } from "./boss-fight.js";
import { endStep4, resolveStep4Merge, step4Active, step4Blocked } from "./tutorial-patch.js";
import { burst, cellCenter, floatText, ring, shake, vibrate } from "./fx.js";
import { sdk } from "./sdk.js";
import { t, itemName } from "./i18n.js";
import { nominalSpawn, coinMult, mergeBonus, sellValue, REBIRTH_LEVEL, TROPHY_FAMILIES, TROPHY_GEMS, START_BOARD, canRebirth, rebirthGain, trophyTier } from "./state.js";
import { CHAPTERS, PER_CHAPTER, TOTAL_LEVELS, DIFFS, goalMet, hasPair, levelDef, rewardsFor as levelRewards, starsFor as levelStars } from "./levels.js";
import { QUEST_TYPES, BONUS_CHEST, trackQuest, AD_COOLDOWN_MS, BUILDINGS, CUSTOMERS, DAILY, buildingLevel, buildingPrice, buildingUnlocked, customerStage, giftCooldown, giftLevel, orderPayout, freeCell, unlockedCells, unlocksAt, MAX_LEVEL, UPGRADES, clamp, dailyAvailable, dailyNextDay, ensureOrders, makeOrder, orderXp, orderReady, persist, spawnCost, state, todayKey, xpNeeded } from "./state.js";

// UI and board rendering register themselves here so game rules stay free of DOM code.
export const hooks = { renderItem() {}, refresh() {}, popup() {}, toast() {}, layout() {}, patchCleared() {}, bossPending() {} };

export function addXp(amount) {
  state.xp += amount;
  while (state.xp >= xpNeeded()) {
    state.xp -= xpNeeded(); state.level += 1; state.gems += 5;
    hooks.layout();
    const unlocks = unlocksAt(state.level);
    // Only milestone levels interrupt with a popup; the rest are a quick banner so early play flows.
    if (unlocks.some((u) => u.key === "unlockCells") || state.level % 5 === 0) hooks.popup("levelup", { level: state.level, gems: 5, unlocks });
    else hooks.toast(`${t("levelUp")} ${state.level} · +5 ${t("gems")}`);
    audio.play("levelup");
  }
}

// If the tutorial patch is the last empty cell, drop it so spawning is never blocked by the guide.
export function releaseStep4IfBlocked() {
  if (!step4Active() || freeCell() >= 0) return false;
  const info = endStep4(); track("tutorial_step_4_dropped", { reason: "board_blocked", seconds: info.seconds }); hooks.layout(); return true;
}

export function spawn() {
  if (state.levelRun) return levelSpawn();
  releaseStep4IfBlocked();
  const target = freeCell();
  if (target < 0) { audio.play("error"); return hooks.toast(t("boardFull")); }
  const cost = spawnCost();
  if (state.coins < cost) { audio.play("error"); return hooks.toast(t("notEnough")); }
  state.coins -= cost; state.spawns += 1; trackQuest("spawn");
  state.board[target] = Math.random() < UPGRADES.luck.value(state.upgrades.luck) ? 2 : 1;
  hooks.renderItem(target, true); audio.play("spawn"); vibrate(8);
  const pos = cellCenter(target); if (pos) burst(pos.x, pos.y, { count: 6, spread: 36 });
  persist(); hooks.refresh();
}

export function claimGift() {
  const wait = giftCooldown() - (Date.now() - state.lastGift);
  if (wait > 0) return hooks.toast(`${t("gift")} ${Math.ceil(wait / 1000)}s`);
  const target = freeCell();
  if (target < 0) return hooks.toast(t("makeRoom"));
  state.lastGift = Date.now(); state.board[target] = giftLevel();
  hooks.renderItem(target, true); audio.play("reward"); persist(); hooks.refresh(); hooks.toast(t("giftGot"));
}

/* ---------- Factory fire: an optional-ad event. Every path (ad, gems, tapping) fixes it, and it burns out on its own. ---------- */
export const fire = { cells: new Map(), until: 0 };
export const FIRE_GEM_COST = 3;
export const fireActive = () => fire.cells.size > 0;
export function startFire() {
  const pool = Array.from({ length: unlockedCells() }, (_, i) => i).sort(() => Math.random() - 0.5);
  fire.cells = new Map(pool.slice(0, 3).map((i) => [i, 3])); fire.until = Date.now() + 90000; hooks.layout?.();
}
export function extinguishAll(silent = false) {
  for (const i of fire.cells.keys()) { const pos = cellCenter(i); if (pos && !silent) burst(pos.x, pos.y, { count: 8, spread: 50, hue: 160 }); }
  fire.cells.clear(); fire.until = 0; hooks.layout?.(); if (!silent) audio.play("reward");
}
export function douse(index) {
  if (!fire.cells.has(index)) return false;
  const hp = fire.cells.get(index) - 1; audio.play("click", 0.3, 1.5); vibrate(10);
  const pos = cellCenter(index); if (pos) burst(pos.x, pos.y, { count: 4, spread: 26, hue: 160 });
  if (hp <= 0) fire.cells.delete(index); else fire.cells.set(index, hp);
  if (!fire.cells.size) { fire.until = 0; audio.play("reward"); }
  hooks.layout?.(); return true;
}
export function fireTick() { if (fire.until && Date.now() >= fire.until) { extinguishAll(true); return "out"; } return null; }

/* ---------- Sneaky Sam the robber / Officer Bo the police (optional-ad event, always free to resolve) ---------- */
export const robber = { active: false, until: 0, hp: 0, cell: -1 };
export const ROBBER_GEM_COST = 2;
export const stolenAmount = () => Math.max(0, Math.min(Math.floor(state.coins * 0.08), Math.round(nominalSpawn() * 10)));
export function startRobber() { robber.active = true; robber.until = Date.now() + 25000; robber.hp = 3; robber.cell = -1; }
export function endRobber() { robber.active = false; robber.until = 0; robber.cell = -1; }
// Catching him (tap or police) pays back a bounty; letting the timer run out costs a small, capped amount of coins.
export function robberBounty() { return Math.round(nominalSpawn() * 8 * coinMult()); }
export function catchRobber() {
  if (!robber.active) return null;
  const coins = robberBounty(); state.coins += coins; state.gems += 1; state.stats.robbers += 1; endRobber(); audio.play("levelup"); persist(); hooks.refresh();
  return { coins, gems: 1 };
}
export function robberTick() {
  if (robber.active && Date.now() >= robber.until) { const lost = stolenAmount(); state.coins -= lost; endRobber(); persist(); hooks.refresh(); return lost; }
  return null;
}

let combo = 0; let comboAt = 0;

export function mergeOrSwap(from, to) {
  const source = state.board[from]; const target = state.board[to];
  if (state.levelRun?.bossPending) return; // board is frozen until the boss fight ends
  if (!source || from === to || to >= unlockedCells() || fire.cells.has(from) || fire.cells.has(to)) return;
  if (FEATURES.sourPatch && state.levelRun && (isSourBlocked(state.levelRun.sourCells, from) || isSourBlocked(state.levelRun.sourCells, to))) { shake(4); vibrate(14); return; }
  if (step4Active() && (isSourBlocked(step4Blocked(), from) || isSourBlocked(step4Blocked(), to))) { shake(4); vibrate(14); return; }
  if (!target) { state.board[to] = source; state.board[from] = 0; audio.play("drop"); vibrate(8); }
  else if (source === target && source < MAX_LEVEL) {
    const now = Date.now(); combo = now - comboAt < 2500 ? combo + 1 : 1; comboAt = now;
    const gain = Math.round(mergeBonus(source + 1) * (1 + 0.25 * (Math.min(combo, 6) - 1))); // combo bonus caps at x2.25
    state.board[to] = source + 1; state.board[from] = 0; if (!state.levelRun) { state.coins += gain; addXp(source * 2); }
    audio.play("merge", 0.55, Math.min(1.6, 1 + 0.07 * (combo - 1))); vibrate(combo > 2 ? 30 : 18);
    const pos = cellCenter(to);
    if (pos) {
      burst(pos.x, pos.y, { count: 8 + Math.min(10, source * 2), spread: 50 + source * 8 }); ring(pos.x, pos.y);
      if (!state.levelRun) floatText(pos.x, pos.y - 20, `+${gain}`);
      if (combo >= 2) floatText(pos.x, pos.y - 56, `Combo x${combo}!`, "combo");
    }
    if (source >= 5) shake(2 + source);
    if (!state.levelRun && source + 1 > state.maxTier) {
      state.maxTier = source + 1; const gems = Math.max(1, source - 1); state.gems += gems;
      if (source + 1 >= 5) hooks.popup("discover", { level: source + 1, gems });
      else { hooks.toast(`${t("discovered")} ${itemName(source + 1)} +${gems}`); }
    }
    if (!state.levelRun && source + 1 === MAX_LEVEL) { state.gems += 3; hooks.toast("Lollipop tree! +3 💎"); }
    if (!state.levelRun) { state.stats.merges += 1; trackQuest("merge"); trackOnce("first_merge", { elapsedSeconds: elapsedSeconds() }); }
    if (FEATURES.sourPatch && state.levelRun) {
      const run = state.levelRun;
      const result = resolveAdjacentPatches(run.sourCells, to, source + 1);
      run.sourCells = result.sourCells;
      for (const hit of result.hits) track("patch_hit", { cell: hit.cell, damage: hit.damage, weakness: hit.weakness });
      for (const patch of result.cleared) {
        run.patchesCleared += 1;
        const coins = Math.round((120 + 50 * run.n) * FEATURES.sourPatchCoinRewardMultiplier);
        state.coins += coins;
        track("patch_cleared", { cell: patch.cell, monsterKey: patch.monsterKey, coins });
        hooks.layout();
        hooks.patchCleared(patch.cell, patch.monsterKey);
        const patchPos = cellCenter(patch.cell); if (patchPos) floatText(patchPos.x, patchPos.y - 18, `+${coins}`, "combo", "coin");
      }
    }
    if (step4Active() && !state.levelRun) {
      const merged = resolveStep4Merge(to, source + 1);
      if (merged.cleared) {
        const coins = FEATURES.tutorialStep4CoinReward; if (coins > 0) state.coins += coins;
        track("tutorial_step_4_cleared", { seconds: merged.info.seconds, ms: merged.info.ms, merges: merged.info.merges, coins });
        hooks.patchCleared(merged.cell, merged.info.monsterKey); hooks.toast(t("guideStep4Clear"));
        const patchPos = cellCenter(merged.cell); if (patchPos && coins > 0) floatText(patchPos.x, patchPos.y - 18, `+${coins}`, "combo", "coin");
      }
    }
    hooks.merged?.(source + 1, combo);
  } else { [state.board[from], state.board[to]] = [state.board[to], state.board[from]]; audio.play("drop"); vibrate(8); }
  hooks.renderItem(from); hooks.renderItem(to, true); persist(); hooks.refresh();
  if (state.levelRun) checkLevel();
}

// Selling is the only way to turn a candy straight into coins (no idle income exists).
export function sellCandy(index) {
  if (state.levelRun || fire.cells.has(index)) return false;
  const level = state.board[index]; if (!(level > 0)) return false;
  const value = sellValue(level);
  state.board[index] = 0; state.coins += value; state.stats.sold += 1; trackQuest("sell");
  audio.play("reward", 0.45, 1.3); vibrate(12);
  const pos = cellCenter(index); if (pos) { floatText(pos.x, pos.y - 10, `+${value}`, "combo", "coin"); burst(pos.x, pos.y, { count: 6, spread: 36, hue: 10 }); }
  hooks.renderItem(index); persist(); hooks.refresh(); return true;
}

export function deliverOrder(index = state.orderIndex) {
  const order = state.orders[index];
  if (!order || !orderReady(order)) { audio.play("error"); return false; }
  for (const item of order.items) {
    for (let n = 0; n < item.qty; n += 1) { const cell = state.board.indexOf(item.level); state.board[cell] = 0; hooks.renderItem(cell); }
  }
  trackQuest("deliver"); state.stats.delivered += 1;
  trackOnce("first_order_delivered", { elapsedSeconds: elapsedSeconds() });
  const payout = orderPayout(order);
  const stageBefore = customerStage(order.who);
  const id = CUSTOMERS[order.who].id;
  state.customers[id] = (state.customers[id] || 0) + 1;
  const newStage = customerStage(order.who) > stageBefore ? customerStage(order.who) : -1;
  const starsBefore = state.stars;
  state.coins += payout.coins; state.gems += payout.gems; state.stars += payout.stars;
  state.orders[index] = makeOrder(); ensureOrders();
  audio.play("reward");
  hooks.popup("order", { order, payout, newStage });
  for (const [key, def] of Object.entries(BUILDINGS)) if (starsBefore < def.stars && state.stars >= def.stars) hooks.toast(`${t(def.name)} ${t("canRestore")}`);
  addXp(orderXp(order));
  persist(); hooks.refresh();
  return true;
}

export function restoreBuilding(key) {
  const price = buildingPrice(key);
  if (price === null || !buildingUnlocked(key) || state.gems < price) { audio.play("error"); return false; }
  state.gems -= price; state.town[key] = buildingLevel(key) + 1;
  audio.play("levelup"); persist(); hooks.refresh(); return true;
}

export function upgradePrice(key) { const lv = state.upgrades[key]; return lv >= UPGRADES[key].max ? null : UPGRADES[key].price(lv); }
export function buyUpgrade(key) {
  const price = upgradePrice(key);
  if (price === null || state.level < UPGRADES[key].unlock || state.coins < price) { audio.play("error"); return false; }
  state.coins -= price; state.upgrades[key] += 1; audio.play("reward"); persist(); hooks.refresh(); return true;
}

export function claimDaily() {
  if (!dailyAvailable()) return null;
  const day = dailyNextDay(); const reward = DAILY[day];
  state.daily = { streak: day + 1, lastDay: todayKey() };
  state.coins += reward.coins; state.gems += reward.gems || 0;
  audio.play("reward"); persist(); hooks.refresh();
  return { day, ...reward };
}

export const EXCHANGE = [{ gems: 5, coins: 500 }, { gems: 20, coins: 2500, best: true }, { gems: 50, coins: 7500 }];
export function exchange(pack) {
  if (state.gems < pack.gems) { audio.play("error"); return hooks.toast(t("needGems")); }
  state.gems -= pack.gems; state.coins += pack.coins; audio.play("reward"); persist(); hooks.refresh();
}

export const adWait = () => Math.max(0, state.adReadyAt - Date.now());
export const AD_GEMS = 5;
// Rewarded ads only pay out when the SDK confirms the ad finished (never on error).
export async function watchAdForGems() {
  if (adWait() > 0) return false;
  const ok = await sdk.rewardedAd();
  if (!ok) { hooks.toast(t("adFailed")); return false; }
  state.gems += AD_GEMS; state.adReadyAt = Date.now() + AD_COOLDOWN_MS;
  audio.play("reward"); persist(); hooks.refresh(); hooks.toast(`${t("rewardedNote")} +${AD_GEMS} 💎`);
  return true;
}

export const offlineEarnings = () => null; // no idle income, so nothing accrues while away
export { itemName };

export function claimQuest(index) {
  const quest = state.quests.list[index];
  if (!quest || quest.claimed || quest.progress < quest.target) return false;
  const r = QUEST_TYPES[quest.id].reward; quest.claimed = true;
  state.coins += r.coins || 0; state.gems += r.gems || 0; audio.play("reward"); persist(); hooks.refresh(); return true;
}
export function claimQuestBonus() {
  const q = state.quests;
  if (q.bonusClaimed || q.list.length !== 3 || !q.list.every((x) => x.claimed)) return false;
  q.bonusClaimed = true; state.coins += BONUS_CHEST.coins; state.gems += BONUS_CHEST.gems; audio.play("levelup"); persist(); hooks.refresh(); return true;
}
export function startBoost(seconds) {
  const now = Date.now(); state.boostUntil = Math.min(now + 10 * 60e3, Math.max(now, state.boostUntil) + seconds * 1000); persist(); hooks.refresh();
}

/* ---------- Sugarvale Quest (levels) ---------- */
export function enterLevel(n, diff) {
  resetBoss();
  if (step4Active()) { const info = endStep4(); track("tutorial_step_4_dropped", { reason: "left_factory", seconds: info.seconds }); }
  const def = levelDef(n, diff);
  const sourCells = FEATURES.sourPatch ? Object.fromEntries(def.patches.map((patch) => [patch.cell, { sour: { monsterKey: CHAPTERS[def.chapter].boss, weakness: patch.weakness, hp: patch.hp } }])) : {};
  state.levelRun = { n, diff, def, spawnsLeft: def.spawns, total: def.spawns, cells: def.cells, stash: [...state.board], over: false, sourCells, patchesCleared: 0, spawnsUsed: 0, spreadEvery: def.spreadEvery };
  state.board = [...def.start]; persist();
  track("quest_level_start", { level: n, spawnsLeft: def.spawns });
  for (const patch of def.patches) track("patch_spawned", { cell: patch.cell, monsterKey: CHAPTERS[def.chapter].boss, weakness: patch.weakness, hp: patch.hp });
  sdk.bridgeMessage("level_started", { world: "sugarvale", level: String(n) });
}
export function leaveLevel() {
  resetBoss();
  if (!state.levelRun) return;
  state.board = state.levelRun.stash; state.levelRun = null; persist();
}
function levelSpawn() {
  const run = state.levelRun; if (run.over || run.bossPending) return;
  const target = freeCell();
  if (run.spawnsLeft <= 0) { audio.play("error"); return hooks.toast(t("noSpawns")); }
  if (target < 0) { audio.play("error"); return hooks.toast(t("boardFull")); }
  run.spawnsLeft -= 1; run.spawnsUsed += 1; state.board[target] = Math.random() < 0.2 ? 2 : 1;
  if (FEATURES.sourPatch && run.spreadEvery > 0) {
    const spread = spreadFogOnSpawn(run.sourCells, state.board, run.cells, run.spawnsUsed, run.spreadEvery);
    if (spread.fog) { run.sourCells = spread.sourCells; track("fog_spawned", { cell: spread.fog.cell, parentCell: spread.fog.parentCell, spawns: run.spawnsUsed }); hooks.layout(); }
  }
  hooks.renderItem(target, true); audio.play("spawn"); vibrate(8);
  const pos = cellCenter(target); if (pos) burst(pos.x, pos.y, { count: 6, spread: 36 });
  hooks.refresh(); checkLevel();
}
export function checkLevel() {
  const run = state.levelRun; if (!run || run.over) return;
  const outcome = levelOutcome({ boss: run.def.boss, flag: bossEnabled(), pending: run.bossPending, goalMet: goalMet(run.def.goal, state.board, run), noSpawns: run.spawnsLeft <= 0 || freeCell() < 0, hasPair: hasPair(state.board, run.cells, run.sourCells) });
  if (outcome === "win") finishLevel(true);
  else if (outcome === "lose") finishLevel(false);
  else if (outcome === "bossPending") { enterBossPending(run); hooks.refresh(); hooks.bossPending(); }
}
// Called when the boss fight is won: the existing win logic runs unchanged (stars from spawns left, same rewards).
export function bossWon(b) { const run = state.levelRun; if (!run || !run.bossPending) return; winBoss(run, b); finishLevel(true); }
function finishLevel(win) {
  const run = state.levelRun; run.over = true;
  const key = String(run.n); const prev = state.levels.stars[key] || 0;
  let stars = 0; let rewards = { coins: 0, gems: 0 }; let chapterDone = false;
  if (win) {
    stars = levelStars(run.spawnsLeft, run.total);
    rewards = levelRewards(run.n, stars, prev, run.diff);
    state.coins += rewards.coins; state.gems += rewards.gems;
    state.levels.stars[key] = Math.max(prev, stars);
    state.levels.unlocked = Math.min(TOTAL_LEVELS, Math.max(state.levels.unlocked, run.n + 1));
    const ch = Math.floor((run.n - 1) / PER_CHAPTER);
    if (run.n % PER_CHAPTER === 0 && !state.story.seen[`done${ch}`]) { state.story.seen[`done${ch}`] = true; state.story.pages += 1; state.gems += 8; chapterDone = ch + 1; }
  }
  audio.play(win ? "levelup" : "error"); persist();
  track(win ? "quest_level_clear" : "quest_level_fail", { level: run.n, spawnsLeft: run.spawnsLeft });
  sdk.bridgeMessage(win ? "level_completed" : "level_failed", { world: "sugarvale", level: String(run.n) });
  setTimeout(() => hooks.popup("levelEnd", { win, stars, rewards, n: run.n, diff: run.diff, chapterDone, left: run.spawnsLeft }), 450);
}
export { CHAPTERS, DIFFS, TOTAL_LEVELS };

export function claimTrophy(id) {
  const fam = TROPHY_FAMILIES.find((f) => f.id === id); if (!fam) return false;
  const i = trophyTier(fam); if (i === null || fam.value() < fam.targets[i]) { audio.play("error"); return false; }
  state.trophies[`${id}:${i}`] = true; state.gems += TROPHY_GEMS[i]; audio.play("levelup"); persist(); hooks.refresh(); return true;
}

// Grand Reopening: trade this run's Factory progress for permanent Golden Sprinkles.
export function rebirth() {
  if (!canRebirth() || state.levelRun) return false;
  const gain = rebirthGain();
  state.prestige.sprinkles += gain; state.prestige.rebirths += 1; state.prestige.winsClaimed = state.event.wins;
  Object.assign(state, { coins: 60, spawns: 0, board: [...START_BOARD], orders: [], orderIndex: 0, xp: 0, level: 1, upgrades: { income: 0, spawn: 0, luck: 0, shield: 0 }, lastGift: 0, adReadyAt: 0, boostUntil: 0 });
  state.quests = { day: "", list: [], bonusClaimed: false };
  state.event.nextAt = 0; state.event.warnUntil = 0; state.event.monster = null;
  ensureOrders(); persist(); hooks.layout?.(); hooks.refresh(); audio.play("levelup");
  hooks.popup("rebirthed", { gain, total: state.prestige.sprinkles });
  return true;
}
export { canRebirth, rebirthGain, REBIRTH_LEVEL };

