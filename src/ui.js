import { audio } from "./audio.js";
import { FEATURES } from "./features.js";
import { isSourBlocked } from "./sour-patch-rules.js";
import { track } from "./telemetry.js";
import { portrait } from "./characters.js";
import { SPEAKERS, STORY, PER_CHAPTER, goalMet, goalProgress, levelDef } from "./levels.js";
import { burst, cellCenter, floatText, setHaptics, vibrate } from "./fx.js";
import { sdk } from "./sdk.js";
import { LANGS, detectLang, getLang, itemName, setLang, t } from "./i18n.js";
import { robber, startRobber, catchRobber, robberTick, stolenAmount, robberBounty, ROBBER_GEM_COST, fire, fireActive, startFire, extinguishAll, douse, fireTick, FIRE_GEM_COST, sellCandy, claimTrophy, rebirth, canRebirth, rebirthGain, REBIRTH_LEVEL, enterLevel, leaveLevel, CHAPTERS, DIFFS, TOTAL_LEVELS, claimQuest, claimQuestBonus, startBoost, addXp, restoreBuilding, AD_GEMS, EXCHANGE, adWait, buyUpgrade, claimDaily, claimGift, deliverOrder, exchange, hooks, mergeOrSwap, releaseStep4IfBlocked, bossWon, spawn, upgradePrice, watchAdForGems } from "./actions.js";
import { EVENT, MONSTERS, bestSquad, endEvent, eventTick, makeMonster, powerOf, rewardsFor, startBattle, starsFor, stepBattle, tapBattle, topCandies, warnLeft } from "./event.js";
import { coinMult, nominalSpawn, sellValue, SPRINKLE_BONUS, TROPHY_FAMILIES, TROPHY_GEMS, trophyTier, trophiesClaimable, restoredPercent, BONUS_CHEST, QUEST_TYPES, ensureQuests, msToTomorrow, questsClaimable, trackQuest } from "./state.js";
import { giftCooldown } from "./state.js";
import { advanceGuide, guideActive, guideText } from "./guide.js";
import { questDoubleOffer } from "./quest-double.js";
import { bossCueOn, bossFightFor, bossTapProgress, defenderRows, bossHpLeft, bossTitle, retreatBoss, stepBoss, tapBoss, trackBossResume, trackBossStart } from "./boss-fight.js";
import { eventsMayRun, fireDue, robberDue, step4MayStart } from "./event-gates.js";
import { canArmStep4, endStep4, pickStep4Patch, startStep4, step4Active, step4Cell, step4Info, step4Patch, step4Targets } from "./tutorial-patch.js";
import { requestLine, thanksLine } from "./state.js";
import { LINES, GRANNY_LINES } from "./lines.js";
import { BUILDINGS, CUSTOMERS, FRIEND_STAGES, DAILY, SIZE, buildingLevel, buildingPrice, buildingUnlocked, customerStage, orderPayout, townReadyCount, UPGRADES, cellUnlockLevel, freeCell, unlockedCells, dailyAvailable, dailyNextDay, ensureOrders, formatNumber, orderReady, persist, resetState, spawnCost, state, xpNeeded } from "./state.js";

const $ = (selector) => document.querySelector(selector);
const ico = (name) => `<span class="ico ${name}" aria-hidden="true"></span>`;
const icon = (name) => `<span class="icon ${name}" aria-hidden="true"></span>`;
const sweet = (level, cls = "order-item") => `<span class="${cls} merge-${level}" role="img" aria-label="${itemName(level)}"></span>`;
const fmtTime = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s` : `${Math.floor(s)}s`);

let screen = "loading"; // loading | menu | board
const modals = []; // stack of { el, kind, render }
const popupQueue = [];
let popupOpen = false;
let levelsClearedThisSession = 0;
let hintTimer = null;
const adOpportunityLogged = new Set();
function adAvailable(placement, canDisplay = true) {
  const shown = Boolean(sdk.adsAvailable && canDisplay);
  if (!adOpportunityLogged.has(placement)) { adOpportunityLogged.add(placement); track("ad_opportunity", { placement, shown }); }
  return shown;
}

/* ---------- ads: hide every ad button once the platform says ads are off (Basic Launch, adblock) ---------- */
const syncAds = () => document.body.classList.toggle("no-ads", sdk.available && !sdk.adsAvailable);
const adFail = () => { syncAds(); if (sdk.adsAvailable) toast(t("adFailed")); };
sdk.onAudioChange(syncAds);

/* ---------- gameplay state for the platform ---------- */
function syncGameplay() {
  document.body.dataset.screen = screen;
  const fighting = (phase === "fight" && battle && !battle.done) || (bossPhase === "fight" && boss && !boss.done);
  if ((screen === "board" || screen === "level") && (modals.length === 0 || fighting)) sdk.gameplayStart(); else sdk.gameplayStop();
}

/* ---------- board cells (shared with the 3D layer) ---------- */
export function renderDomCell(index, pulse = false) {
  const cell = document.querySelector(`.ui-cell[data-index="${index}"]`);
  if (!cell) return;
  cell.innerHTML = "";
  const level = state.board[index];
  const featureOn = FEATURES.sourPatch && state.levelRun;
  const tutorial = !state.levelRun ? step4Patch(index) : null; // transient tutorial patch (never saved)
  const blocker = featureOn ? state.levelRun.sourCells?.[index] : tutorial ? { sour: tutorial } : null;
  cell.classList.toggle("sour-patch", Boolean(blocker?.sour)); cell.classList.toggle("sour-fog", Boolean(blocker?.fog));
  if (blocker?.sour) {
    const patch = blocker.sour;
    cell.insertAdjacentHTML("beforeend", `${level ? `<span class="merge-icon merge-${level} sour-desaturate"></span>` : ""}<span class="sour-overlay">${portrait(patch.monsterKey, { size: 34 })}</span>${tutorial ? "" : `<span class="sour-weakness merge-icon merge-${patch.weakness}"></span>`}<span class="sour-pips">${"●".repeat(Math.max(0, patch.hp))}</span>`);
    return;
  }
  if (blocker?.fog) { cell.insertAdjacentHTML("beforeend", `<span class="fog-overlay">✦</span>`); return; }
  if (!level) return;
  cell.insertAdjacentHTML("beforeend", `<span class="merge-icon merge-${level}${pulse ? " pulse" : ""}" role="img" aria-label="${itemName(level)}"></span><span class="level-tag">${level}</span>`);
}
function renderDomBoard() {
  for (let i = 0; i < SIZE; i += 1) {
    renderDomCell(i);
    const cell = document.querySelector(`.ui-cell[data-index="${i}"]`);
    const locked = i >= unlockedCells();
    cell?.classList.toggle("locked", locked); cell?.classList.toggle("fire", fire.cells.has(i)); if (cell) cell.dataset.hp = fire.cells.get(i) || "";
    if (cell && locked) cell.innerHTML = `${icon("lock")}${state.levelRun ? "" : `<span class="lock-label">${t("level")} ${cellUnlockLevel(i)}</span>`}`;
  }
}

/* ---------- toast ---------- */
function toast(message) {
  const node = $("#toast"); node.textContent = message; node.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove("show"), 1500);
}

/* ---------- modal system ---------- */
function openModal(kind, { title, render, onClose, sheet = false, closable = true }) {
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `<div class="modal${sheet ? " sheet" : ""}" role="dialog" aria-modal="true" aria-label="${title}">
    <header><h2>${title}</h2>${closable ? `<button class="close-x" aria-label="${t("close")}">✕</button>` : ""}</header><div class="modal-body"></div></div>`;
  $("#overlay").appendChild(backdrop);
  const entry = { el: backdrop, kind, render, onClose, last: "", closable };
  modals.push(entry);
  if (closable) {
    backdrop.querySelector(".close-x").addEventListener("click", () => { if (!entry.locked) closeModal(entry); });
    backdrop.addEventListener("pointerdown", (event) => { if (event.target === backdrop && !entry.locked) closeModal(entry); });
  }
  paintModal(entry, true);
  audio.play("open"); syncGameplay();
  return entry;
}
function paintModal(entry, force = false) {
  const body = entry.el.querySelector(".modal-body");
  const html = entry.render();
  if (!force && html.html === entry.last) return;
  entry.last = html.html;
  const scroller = body.querySelector(".scroll");
  const top = scroller ? scroller.scrollTop : 0; // keep scroll position across re-renders
  body.innerHTML = html.html;
  const next = body.querySelector(".scroll"); if (next) next.scrollTop = top;
  html.bind?.(body, entry);
}
function closeModal(entry) {
  const i = modals.indexOf(entry); if (i < 0) return;
  modals.splice(i, 1); entry.el.remove(); audio.play("close");
  entry.onClose?.();
  if (entry.kind === "popup") { popupOpen = false; nextPopup(); }
  syncGameplay();
}
const closeAllPanels = () => [...modals].forEach((m) => closeModal(m));
const repaintModals = () => modals.forEach((m) => paintModal(m));

const unlockText = (u) => u.key === "unlockCells" ? `${u.n} ${t("unlockCells")}` : u.key === "unlockUpgrade" ? `${t(u.name)}` : `${t("unlockTier")} ${itemName(u.n)}`;
/* ---------- popups (queued so several rewards never overlap) ---------- */
function showPopup(type, data) { if (type === "levelEnd" && data.win) levelsClearedThisSession += 1; popupQueue.push({ type, data }); nextPopup(); }
function nextPopup() {
  if (popupOpen || screen === "loading") return;
  const item = popupQueue.shift(); if (!item) return;
  popupOpen = true;
  POPUPS[item.type](item.data);
}
const done = (label) => `<button class="cta" data-close>${label}</button>`;
const bindClose = (body, entry) => body.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(entry)));
const popup = (title, render, onClose) => openModal("popup", { title, render, closable: false, onClose });
const POPUPS = {
  levelup: ({ level, gems, unlocks = [] }) => popup(t("levelUp"), () => ({ html: `<div class="burst">${icon("star")}</div><p class="big">${t("newLevel")} <b>${level}</b></p><p class="reward-line">${t("levelReward")}: ${icon("gem")} +${gems}</p>
    ${unlocks.length ? `<div class="unlocks"><b>${t("unlocked")}</b>${unlocks.map((u) => `<span>${icon("lock")} ${unlockText(u)}</span>`).join("")}</div>` : ""}${done(t("continue"))}`, bind: bindClose })),
  order: ({ order, payout, newStage }) => { const c = CUSTOMERS[order.who]; const line = newStage >= 0 ? c.lines[newStage] : thanksLine(order.who); return popup(t("orderComplete"), () => ({
    html: `<div class="reaction">${portrait(c.id, { size: 96 })}</div><p class="bubble">${line}</p>${payout.tip ? `<p class="friend-up">${t("vipTip")}</p>` : ""}
      ${newStage >= 0 ? `<p class="friend-up">💖 ${c.name}: ${t(`stage${newStage}`)}! +${Math.round(FRIEND_STAGES[newStage].bonus * 100)}%</p>` : ""}
      <div class="payout">${order.items.map((i) => `<span>${sweet(i.level, "order-item small")}×${i.qty}</span>`).join("")}</div>
      <div class="reward-line">${icon("coin")} +${payout.coins} ${payout.gems ? `${icon("gem")} +${payout.gems}` : ""}</div>
      <div class="stars">${Array.from({ length: 2 }, (_, i) => icon(i < payout.stars ? "star" : "empty-star")).join("")}</div>
      ${done(t("nextOrder"))}${adAvailable("order_double") && payout.coins > 0 ? `<button class="cta ad small" data-double>${icon("ad")} ${t("doubleCoins")} +${formatNumber(payout.coins)}</button>` : ""}`,
    bind: (body, entry) => { bindClose(body, entry); body.querySelector("[data-double]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { state.coins += payout.coins; persist(); refreshHUD(); toast(`+${formatNumber(payout.coins)}`); btn.remove(); } else { adFail(); btn.disabled = false; } }); } })); },
  guideWelcome: () => popup(t("guideTitle"), () => ({ html: `<div class="reaction">${portrait("granny", { size: 90 })}</div><p class="big">${t("guideIntro")}</p>
    <ol class="guide-steps"><li>${t("guideList1")}</li><li>${t("guideList2")}</li><li>${t("guideList3")}</li></ol>${done(t("guideStart"))}`, bind: bindClose })),
  guideDone: ({ coins }) => popup(t("guideDoneTitle"), () => ({ html: `<div class="reaction">${portrait("granny", { size: 96 })}</div><p class="big">${t("guideDoneBody")}</p><div class="reward-line">${icon("coin")} +${formatNumber(coins)}</div>${done(t("continue"))}`, bind: bindClose }), () => { if (step4Phase === "armed") step4Phase = "ready"; }),
  discover: ({ level, gems }) => popup(t("discovered"), () => ({ html: `<div class="burst">${sweet(level, "order-item huge")}</div><p class="big">${itemName(level)}</p><p class="reward-line">${icon("gem")} +${gems}</p>${done(t("continue"))}`, bind: bindClose })),
  intro: () => popup(t("introTitle"), () => ({ html: `<div class="reaction">${portrait("granny", { size: 110 })}</div><p class="big">${t("introBody")}</p>${done(t("play"))}`, bind: bindClose })),
  offline: ({ seconds, reward }) => popup(t("welcomeBack"), () => ({
    html: `<p>${t("offlineFor")} <b>${fmtTime(seconds)}</b></p><p class="big">${t("offlineEarned")}</p><div class="reward-line">${icon("coin")} +${formatNumber(reward)}</div>
      ${adAvailable("offline_double") ? `<button class="cta ad" data-double>${icon("ad")} ${t("doubleAd")}</button>` : ""}${done(t("collect"))}`,
    bind: (body, entry) => {
      bindClose(body, entry);
      body.querySelector("[data-double]")?.addEventListener("click", async (event) => {
        const btn = event.currentTarget; btn.disabled = true;
        if (await sdk.rewardedAd()) { state.coins += reward; persist(); refreshHUD(); toast(`+${formatNumber(reward)}`); closeModal(entry); } else { adFail(); btn.disabled = false; }
      });
    } })),
};

/* ---------- panels ---------- */
const hearts = (who) => "♥".repeat(customerStage(who) + 1) + "♡".repeat(FRIEND_STAGES.length - 1 - customerStage(who));
function ordersPanel() {
  ensureOrders();
  openModal("orders", { title: t("ordersTitle"), sheet: true, render: () => {
    const order = state.orders[state.orderIndex]; const ready = orderReady(order);
    return { html: `<div class="order-nav"><button data-nav="-1" aria-label="${t("prev")}">‹</button><span>${state.orderIndex + 1} / ${state.orders.length}</span><button data-nav="1" aria-label="${t("next")}">›</button></div>
      <div class="customer-card"><div class="customer big">${portrait(CUSTOMERS[order.who].id, { size: 76 })}</div><div class="bubble"><b>${CUSTOMERS[order.who].name}</b>${CUSTOMERS[order.who].rich ? `<span class="vip">VIP</span>` : ""} <small>${hearts(order.who)} ${t(`stage${customerStage(order.who)}`)}</small><br>${requestLine(order)}</div></div>
      <div class="slots">${order.items.map((item) => { const have = Math.min(item.qty, state.board.filter((l) => l === item.level).length); return `<div class="slot ${have >= item.qty ? "ok" : ""}">${sweet(item.level)}<b>${itemName(item.level)}</b><span class="progress">${have}/${item.qty}</span></div>`; }).join("")}</div>
      <div class="reward-line">${t("reward")}: ${icon("coin")} ${orderPayout(order).coins} ${order.gems ? `${icon("gem")} ${order.gems}` : ""} ${icon("star")} ×${order.stars}</div>
      <button class="cta" data-deliver ${ready ? "" : "disabled"}>${t("deliver")}</button>`,
      bind: (body) => {
        body.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => { state.orderIndex = (state.orderIndex + Number(b.dataset.nav) + state.orders.length) % state.orders.length; audio.play("click"); repaintModals(); }));
        body.querySelector("[data-deliver]").addEventListener("click", () => { if (deliverOrder(state.orderIndex)) repaintModals(); });
      } };
  } });
}

function upgradesPanel() {
  openModal("upgrades", { title: t("upgrades"), sheet: true, render: () => ({
    html: `<div class="scroll">${Object.entries(UPGRADES).map(([key, def]) => {
      const lv = state.upgrades[key]; const price = upgradePrice(key); const locked = state.level < def.unlock; const can = !locked && price !== null && state.coins >= price;
      const now = def.fmt(def.value(lv)); const after = price === null ? null : def.fmt(def.value(lv + 1));
      return `<div class="row ${can ? "" : "dim"}">${icon(def.icon)}<div class="row-main"><b>${t(def.name)} <small>${t("level")} ${lv}</small></b><span>${t(def.desc)}</span><span class="delta">${now}${after ? ` → <b>${after}</b>` : ""}</span>${locked ? `<em>${icon("lock")} ${t("unlocksAt")} ${def.unlock}</em>` : !can && price !== null ? `<em>${t("needCoins")}</em>` : ""}</div>
        <button class="buy" data-up="${key}" ${can ? "" : "disabled"}>${locked ? icon("lock") : price === null ? t("maxed") : `${t("upgrade")}<br><small>${icon("coin")}${formatNumber(price)}</small>`}</button></div>`;
    }).join("")}</div>`,
    bind: (body) => body.querySelectorAll("[data-up]").forEach((b) => b.addEventListener("click", () => { if (buyUpgrade(b.dataset.up)) repaintModals(); })),
  }) });
}

function shopPanel() {
  openModal("shop", { title: t("shop"), sheet: true, render: () => ({
    html: `<div class="scroll"><h3>${t("freeSection")}</h3>
      ${sdk.adblocked ? `<p class="sub">${t("adblockNote")}</p>` : ""}${adAvailable("free_gems") ? `<div class="row free">${icon("ad")}<div class="row-main"><b>${t("adOffer")}</b><span>${t("adOfferDesc")}</span><span>${icon("gem")} +${AD_GEMS}</span></div><button class="watch" data-ad ${adWait() > 0 ? "disabled" : ""}>${adWait() > 0 ? `<small>${t("adCooldown")}</small><br><span data-adtimer></span>` : t("watchAd")}</button></div>` : ""}
      ${adAvailable("coin_boost") ? `<div class="row free"><span class="ico bolt big"></span><div class="row-main"><b>${t("boostCard")}</b><span>${t("boostDesc")}</span></div><button class="watch" data-boost>${t("watchAd")}</button></div>` : ""}
      <h3>${t("gemPack")}</h3><p class="sub">${t("gemPackDesc")}</p>
      <div class="packs">${EXCHANGE.map((p, i) => `<div class="pack ${p.best ? "best" : ""}">${p.best ? `<div class="ribbon">${t("bestValue")}</div>` : ""}${icon("gem")}<b>${p.gems}</b><span>→ ${icon("coin")} ${formatNumber(p.coins)}</span><button class="buy" data-ex="${i}" ${state.gems < p.gems ? "disabled" : ""}>${t("buy")}</button></div>`).join("")}</div></div>`,
    bind: (body) => {
      body.querySelector("[data-boost]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { startBoost(120); toast("x2 +2:00"); audio.play("levelup"); } else adFail(); repaintModals(); });
      body.querySelector("[data-ad]")?.addEventListener("click", async (event) => { const btn = event.currentTarget; btn.disabled = true; await watchAdForGems(); repaintModals(); });
      body.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { exchange(EXCHANGE[Number(b.dataset.ex)]); repaintModals(); }));
    },
  }) });
}

function townPanel() {
  openModal("town", { title: t("town"), sheet: true, render: () => {
    const keys = Object.keys(BUILDINGS);
    const next = keys.map((k) => BUILDINGS[k].stars).find((n) => n > state.stars);
    const prev = [0, ...keys.map((k) => BUILDINGS[k].stars)].filter((n) => n <= state.stars).pop();
    const bar = next ? `<div class="town-progress"><span>${icon("star")} ${state.stars} / ${next}</span><div class="xp"><div style="width:${((state.stars - prev) / (next - prev)) * 100}%"></div></div></div>` : "";
    return { html: `<p class="sub">${t("townIntro")}</p>${bar}<div class="scroll">${keys.map((key) => {
      const def = BUILDINGS[key]; const lv = buildingLevel(key); const price = buildingPrice(key); const open = buildingUnlocked(key); const can = open && price !== null && state.gems >= price;
      const now = def.fmt(def.value(lv)); const after = price === null ? null : def.fmt(def.value(lv + 1));
      return `<div class="row building ${lv ? "" : "dim"}"><span class="bicon ${key} ${lv ? "" : "gray"}"></span><div class="row-main"><b>${t(def.name)} <small>${t("level")} ${lv}/${def.max}</small></b><span>${t(def.desc)}</span>
        ${lv || after ? `<span class="delta">${lv ? now : "–"}${after ? ` → <b>${after}</b>` : ""}</span>` : ""}${!open ? `<em>${icon("lock")} ${t("needStars")} ${def.stars}</em>` : !can && price !== null ? `<em>${t("needGems")}</em>` : ""}</div>
        <button class="buy" data-build="${key}" ${can ? "" : "disabled"}>${!open ? icon("lock") : price === null ? t("maxed") : `${lv ? t("upgrade") : t("restore")}<br><small>${icon("gem")}${price}</small>`}</button></div>`;
    }).join("")}
      <div class="row reopen ${canRebirth() ? "" : "dim"}"><span class="ico sparkle big"></span><div class="row-main"><b>${t("reopening")}</b><span>${t("sprinkles")}: ${state.prestige.sprinkles} (+${Math.round(state.prestige.sprinkles * SPRINKLE_BONUS * 100)}% ${t("income")})</span>${canRebirth() ? `<span class="delta">+${rebirthGain()} ${t("sprinkles")}</span>` : `<em>${t("needLevel")} ${REBIRTH_LEVEL}</em>`}</div><button class="buy" data-rebirth>${t("reopen")}</button></div>
      <h3>${t("candyBook")} ${Math.min(8, state.maxTier)}/8</h3><div class="book">${Array.from({ length: 8 }, (_, i) => i + 1).map((l) => l <= state.maxTier ? `<div class="bk">${sweet(l, "order-item small")}<small>${itemName(l)}</small></div>` : `<div class="bk locked"><span class="order-item small gray-${l}"></span><small>???</small></div>`).join("")}</div>
      <h3>${t("friends")}</h3><div class="friends">${CUSTOMERS.map((c, i) => `<div class="friend"><span>${portrait(c.id, { size: 52 })}</span><b>${c.name}</b><small>${hearts(i)}</small></div>`).join("")}</div></div>`,
      bind: (body) => { body.querySelector("[data-rebirth]")?.addEventListener("click", rebirthPanel); body.querySelectorAll("[data-build]").forEach((b) => b.addEventListener("click", () => { if (restoreBuilding(b.dataset.build)) repaintModals(); })); } };
  } });
}

function dailyPanel() {
  openModal("daily", { title: t("dailyTitle"), render: () => {
    const next = dailyNextDay(); const can = dailyAvailable();
    return { html: `<p class="sub">${t("streak")}: <b>${state.daily.streak}</b></p><div class="calendar">${DAILY.map((r, i) => {
      const claimed = can ? i < next : i <= next - 1 || (i === next && false); const isToday = can && i === next;
      return `<div class="day ${claimed ? "claimed" : ""} ${isToday ? "today" : ""}"><small>${isToday ? t("today") : `${t("day")} ${i + 1}`}</small>${icon(i === 6 ? "gift" : "coin")}<b>${r.coins}</b>${r.gems ? `<span>${icon("gem")}${r.gems}</span>` : ""}</div>`;
    }).join("")}</div><button class="cta" data-claim ${can ? "" : "disabled"}>${can ? t("claim") : t("claimed")}</button>${can && adAvailable("daily_double") ? `<button class="cta ad" data-claim2>${icon("ad")} ${t("claimDouble")}</button>` : ""}`,
      bind: (body, entry) => {
        body.querySelector("[data-claim]").addEventListener("click", () => { if (claimDaily()) { toast(t("reward") + " ✓"); closeModal(entry); renderCurrent(); } });
        body.querySelector("[data-claim2]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { const r = claimDaily(); if (r) { state.coins += r.coins; state.gems += r.gems || 0; persist(); refreshHUD(); toast(t("reward") + " x2"); closeModal(entry); renderCurrent(); } } else { adFail(); btn.disabled = false; } });
      } };
  } });
}

function confirmReset() {
  openModal("confirm", { title: t("resetConfirm"), render: () => ({ html: `<p class="big">${t("resetBody")}</p><div class="two"><button class="cta neutral" data-close>${t("cancel")}</button><button class="cta danger" data-erase>${t("erase")}</button></div>`,
    bind: (body, entry) => { bindClose(body, entry); body.querySelector("[data-erase]").addEventListener("click", () => { resetState(); persist(); location.reload(); }); } }) });
}

function creditsPanel() {
  openModal("credits", { title: t("credits"), render: () => ({ html: `<div class="scroll short"><p>${t("creditsBody")}</p></div>${done(t("close"))}`, bind: bindClose }) });
}

function applyLang(code) { state.settings.lang = code; setLang(code); persist(); document.documentElement.lang = code; }
function settingsPanel() {
  openModal("settings", { title: t("settings"), sheet: true, render: () => {
    const s = state.settings;
    const toggle = (key, label) => `<div class="row setting"><b>${label}</b><button class="toggle ${s[key] ? "on" : ""}" data-toggle="${key}" role="switch" aria-checked="${s[key]}">${s[key] ? t("on") : t("off")}</button></div>`;
    return { html: `<div class="scroll">${toggle("sound", t("sound"))}${audio.hasMusic ? toggle("music", t("music")) : ""}${toggle("haptics", t("haptics"))}
      <div class="row setting"><b>${t("language")}</b><div class="seg">${Object.entries(LANGS).map(([c, n]) => `<button data-lang="${c}" class="${getLang() === c ? "on" : ""}">${n}</button>`).join("")}</div></div>
      <button class="row link" data-credits>${t("credits")} ›</button>
      <div class="danger-zone"><button class="cta danger" data-reset>${t("reset")}</button></div></div>`,
      bind: (body, entry) => {
        body.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", () => { s[b.dataset.toggle] = !s[b.dataset.toggle]; audio.configure(s); setHaptics(s.haptics); audio.play("click"); persist(); repaintModals(); }));
        body.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => { applyLang(b.dataset.lang); closeAllPanels(); renderCurrent(); settingsPanel(); }));
        body.querySelector("[data-credits]").addEventListener("click", creditsPanel);
        body.querySelector("[data-reset]").addEventListener("click", confirmReset);
      } };
  } });
}


/* ---------- sour-monster event ---------- */
let phase = "prep"; let battle = null; let squad = []; let rush = false; let evEntry = null; let evTimer = null; let evResult = null;
const stopBattleTimer = () => { clearInterval(evTimer); evTimer = null; battle = null; phase = "prep"; evResult = null; evEntry = null; };
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

function defendPanel() {
  if (evEntry) return;
  if (!state.event.monster) state.event.monster = makeMonster();
  squad = bestSquad(state.event.monster); rush = false; phase = "prep"; evResult = null;
  evEntry = openModal("event", { title: t("sourEvent"), render: evRender, onClose: () => { clearInterval(evTimer); evTimer = null; battle = null; phase = "prep"; evEntry = null; syncGameplay(); } });
}
function evRender() {
  const m = state.event.monster;
  if (phase === "fight") return evFight();
  if (phase === "result") return evResultView();
  const cands = topCandies(10);
  return { html: `<div class="monster-card"><div class="monster big-m">${portrait(m.name, { size: 110 })}</div><b>${t(m.name)}</b><span>HP ${m.hp}</span>${m.weak ? `<span class="weak">${t("weakTo")} ${sweet(m.weak, "order-item small")} ×2</span>` : ""}</div>
    <p class="sub">${t("pickDefenders")} (${squad.length}/${EVENT.maxDefenders})</p>
    <div class="squad">${cands.map((c) => `<button class="def ${squad.includes(c.index) ? "on" : ""}" data-pick="${c.index}">${sweet(c.level, "order-item small")}<small>⚔ ${Math.round(powerOf(c.level, m, rush) * 10) / 10}</small></button>`).join("")}</div>
    <button class="rush ${rush ? "on" : ""}" data-rush ${state.gems < EVENT.rushCost && !rush ? "disabled" : ""}>${icon("gem")} ${EVENT.rushCost} · ${t("rush")}</button>
    <button class="cta danger" data-start ${squad.length ? "" : "disabled"}>${t("startBattle")}</button>`,
    bind: (body) => {
      body.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.pick); squad = squad.includes(i) ? squad.filter((s) => s !== i) : squad.length < EVENT.maxDefenders ? [...squad, i] : squad; audio.play("click"); paintModal(evEntry); }));
      body.querySelector("[data-rush]").addEventListener("click", () => { rush = !rush; audio.play("click"); paintModal(evEntry); });
      body.querySelector("[data-start]").addEventListener("click", beginBattle);
    } };
}
function beginBattle() {
  if (rush) { if (state.gems < EVENT.rushCost) { rush = false; return; } state.gems -= EVENT.rushCost; persist(); refreshHUD(); }
  battle = startBattle(state.event.monster, squad.filter((i) => state.board[i]), rush);
  track("monster_start");
  phase = "fight"; evEntry.locked = true; evEntry.el.querySelector(".close-x")?.classList.add("hidden");
  paintModal(evEntry, true); syncGameplay();
  let last = performance.now();
  evTimer = setInterval(() => { const now = performance.now(); const dt = Math.min(0.25, (now - last) / 1000); last = now; stepBattle(battle, dt); updateFight(); if (battle.done) finishBattle(); }, 100);
}
// Static markup (no live numbers) so the periodic modal repaint never replaces the tap target mid-press.
function evFight() {
  const m = battle.monster;
  return { html: `<div class="timebar"><div id="ev-time"></div></div><p class="sub">${t("tapHint")}</p>
    <button class="monster-tap" id="ev-monster" aria-label="${t(m.name)}"><span class="monster big-m">${portrait(m.name, { size: 130 })}</span></button>
    <div class="hpbar"><div id="ev-hp"></div><b id="ev-hp-text"></b></div>
    <div class="squad fight">${battle.defenders.map((d, i) => `<div class="def on">${sweet(d.level, "order-item small")}<small id="ev-d${i}">0</small></div>`).join("")}</div>
    <button class="cta neutral" data-retreat>${t("retreat")}</button>`,
    bind: (body) => {
      body.querySelector("#ev-monster").addEventListener("pointerdown", (e) => { e.stopPropagation(); if (!battle || battle.done) return; tapBattle(battle); audio.play("click", 0.2); const el = e.currentTarget; el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); updateFight(); if (battle.done) finishBattle(); });
      body.querySelector("[data-retreat]").addEventListener("click", () => { clearInterval(evTimer); evTimer = null; battle = null; phase = "prep"; evEntry.locked = false; evEntry.el.querySelector(".close-x")?.classList.remove("hidden"); paintModal(evEntry, true); syncGameplay(); });
    } };
}
function updateFight() {
  if (!battle) return;
  const $in = (id) => document.getElementById(id);
  $in("ev-time") && ($in("ev-time").style.width = `${(battle.time / EVENT.duration) * 100}%`);
  $in("ev-hp") && ($in("ev-hp").style.width = `${(battle.hp / battle.maxHp) * 100}%`);
  $in("ev-hp-text") && ($in("ev-hp-text").textContent = `${Math.ceil(battle.hp)} / ${battle.maxHp}`);
  battle.defenders.forEach((d, i) => { const n = $in(`ev-d${i}`); if (n) n.textContent = Math.round(d.dmg); });
}
function finishBattle() {
  clearInterval(evTimer); evTimer = null;
  const stars = starsFor(battle); const rewards = rewardsFor(stars);
  track("monster_end", { won: battle.won, stars });
  state.coins += rewards.coins; state.gems += rewards.gems; state.stars += rewards.stars;
  if (stars) { trackQuest("event"); state.event.wins += 1; state.event.best = Math.max(state.event.best, stars); state.event.monster = null; endEvent(); audio.play("levelup"); } else audio.play("error");
  persist(); addXp(rewards.xp);
  evResult = { stars, rewards, won: battle.won, defenders: battle.defenders.map((d) => ({ ...d })), tapDmg: battle.tapDmg, taps: battle.taps, doubled: false };
  battle = null; phase = "result"; evEntry.locked = false; evEntry.el.querySelector(".close-x")?.classList.remove("hidden");
  paintModal(evEntry, true); hooks.refresh(); syncGameplay();
}
function evResultView() {
  const r = evResult; const total = r.defenders.reduce((s, d) => s + d.dmg, 0) + r.tapDmg || 1;
  const bars = [...r.defenders.map((d) => ({ label: sweet(d.level, "order-item small"), dmg: d.dmg })), { label: `<small>${t("taps")} ${r.taps}</small>`, dmg: r.tapDmg }];
  return { html: `<div class="reaction">${r.won ? portrait("granny", { size: 96 }) : portrait(state.event.monster?.name || "monsterLemon", { size: 96, mood: "sad" })}</div><p class="big">${r.won ? t("victory") : t("defeat")}</p>
    <div class="stars">${[0, 1, 2].map((i) => icon(i < r.stars ? "star" : "empty-star")).join("")}</div>
    <div class="reward-line">${icon("coin")} +${formatNumber(r.rewards.coins)} ${r.rewards.gems ? `${icon("gem")} +${r.rewards.gems}` : ""} ${r.rewards.stars ? `${icon("star")} +${r.rewards.stars}` : ""}</div>
    <div class="perf"><b>${t("performance")}</b>${bars.map((b) => `<div class="perf-row">${b.label}<div class="xp"><div style="width:${(b.dmg / total) * 100}%"></div></div><small>${Math.round(b.dmg)}</small></div>`).join("")}</div>
    ${r.won && adAvailable("monster_double") && !r.doubled ? `<button class="cta ad" data-double>${icon("ad")} ${t("doubleAd")}</button>` : ""}
    ${r.won ? `<button class="cta" data-done>${t("continue")}</button>` : `<div class="two"><button class="cta neutral" data-done>${t("close")}</button><button class="cta danger" data-replay>${t("replay")}</button></div>`}`,
    bind: (body, entry) => {
      body.querySelector("[data-done]").addEventListener("click", () => { if (!r.won) endEvent(); closeModal(entry); if (r.won) sdk.midgameAd(); });
      body.querySelector("[data-replay]")?.addEventListener("click", () => { phase = "prep"; evResult = null; squad = bestSquad(state.event.monster); rush = false; paintModal(entry, true); });
      body.querySelector("[data-double]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { state.coins += r.rewards.coins; state.gems += r.rewards.gems; r.doubled = true; persist(); hooks.refresh(); paintModal(entry, true); } else { adFail(); btn.disabled = false; } });
    } };
}
let lastEventState = "";
function updateEventBanner() {
  const banner = $("#event-banner"); if (!banner) return;
  const idle = eventsMayRun({ screen, modalCount: modals.length, inQuest: Boolean(state.levelRun), step4: step4Active() });
  if (screen === "board" && !state.levelRun) { if (!modals.length) { fireSchedule(); robberSchedule(); } else { if (fireActive()) fireTick(); robberTick() !== null && clearRobberSprite(); } }
  else if (robber.active) { clearRobberSprite(); }
  if (idle) {
    const result = eventTick();
    if (result === "warn") { audio.play("error", 0.3); toast(t("monsterIncoming")); persist(); }
    if (result === "left") { toast(t("monsterWandered")); persist(); }
  }
  const left = warnLeft();
  const show = left > 0 && !evEntry;
  banner.style.display = show ? "flex" : "none";
  if (show) { const m = state.event.monster; const text = `${t(m.name)} · ${mmss(left)}`; if (banner.dataset.t !== text) { banner.dataset.t = text; $("#ev-text").textContent = text; if (!$("#ev-face").firstChild) $("#ev-face").innerHTML = portrait(m.name, 30); } }
}



/* ---------- factory fire (optional ad event) ---------- */
let nextFireAt = 0;
const fireLeft = () => Math.max(0, fire.until - Date.now());
function fireAlert() {
  if (!fireActive()) return;
  openModal("fire", { title: t("fireTitle"), render: () => ({
    html: `<div class="fire-art"></div><p class="big">${t("fireBody")}</p>
      ${adAvailable("fire") ? `<button class="cta ad" data-fire-ad>${icon("ad")} ${t("fireAd")}</button>` : ""}
      <button class="cta" data-fire-gems ${state.gems < FIRE_GEM_COST ? "disabled" : ""}>${icon("gem")} ${FIRE_GEM_COST} · ${t("firePay")}</button>
      <button class="cta neutral" data-close>${t("fireSelf")}</button>`,
    bind: (body, entry) => {
      bindClose(body, entry);
      body.querySelector("[data-fire-ad]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { extinguishAll(); state.gems += 2; persist(); refreshHUD(); toast(`${t("fireOut")} +2 ${t("gems")}`); closeModal(entry); } else { adFail(); btn.disabled = false; } });
      body.querySelector("[data-fire-gems]")?.addEventListener("click", () => { if (state.gems >= FIRE_GEM_COST) { state.gems -= FIRE_GEM_COST; extinguishAll(); persist(); refreshHUD(); toast(t("fireOut")); closeModal(entry); } });
    } }) });
}
function fireSchedule() {
  if (!nextFireAt) nextFireAt = Date.now() + 4 * 60e3;
  if (fireTick() === "out") { toast(t("fireBurnedOut")); nextFireAt = Date.now() + (10 + Math.random() * 4) * 60e3; }
  if (fireDue({ fireActive: fireActive(), step4: step4Active(), level: state.level, now: Date.now(), nextFireAt, warnLeft: warnLeft() })) { startFire(); nextFireAt = Date.now() + (10 + Math.random() * 4) * 60e3; audio.play("error", 0.4); fireAlert(); }
}


/* ---------- robber and police ---------- */
let nextRobberAt = 0; let robberEl = null; let robberHopAt = 0;
const robberLeft = () => Math.max(0, robber.until - Date.now());
function clearRobberSprite() { robberEl?.remove(); robberEl = null; }
function showCaught(viaPolice) {
  clearRobberSprite(); const prize = catchRobber(); if (!prize) return;
  popup(t("robberCaught"), () => ({ html: `<div class="duo">${portrait("bo", { size: 96 })}${portrait("sam", { size: 96, mood: "sad" })}</div><p class="big">${viaPolice ? t("policeLine") : t("selfCatchLine")}</p>
    <div class="reward-line">${icon("coin")} +${formatNumber(prize.coins)} ${icon("gem")} +${prize.gems}</div>${done(t("continue"))}`, bind: bindClose }));
  popupOpen = true; // popup() queues through openModal directly, keep the queue in order
}
function robberAlert() {
  if (!robber.active) return;
  openModal("robber", { title: t("robberTitle"), render: () => ({
    html: `<div class="duo">${portrait("sam", { size: 100 })}</div><p class="big">${t("robberBody")} <b>${formatNumber(stolenAmount())}</b> ${t("coinsWord")}</p>
      ${adAvailable("robber_police") ? `<button class="cta ad" data-pol-ad>${icon("ad")} ${t("policeAd")}</button>` : ""}
      <button class="cta" data-pol-gems ${state.gems < ROBBER_GEM_COST ? "disabled" : ""}>${icon("gem")} ${ROBBER_GEM_COST} · ${t("policePay")}</button>
      <button class="cta neutral" data-close>${t("robberSelf")}</button>`,
    bind: (body, entry) => {
      bindClose(body, entry);
      body.querySelector("[data-pol-ad]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd()) { closeModal(entry); showCaught(true); } else { adFail(); btn.disabled = false; } });
      body.querySelector("[data-pol-gems]")?.addEventListener("click", () => { if (state.gems >= ROBBER_GEM_COST) { state.gems -= ROBBER_GEM_COST; closeModal(entry); showCaught(true); } });
    } }) });
}
function hopRobber() {
  const cells = Array.from({ length: unlockedCells() }, (_, i) => i).filter((i) => i !== robber.cell && !fire.cells.has(i));
  robber.cell = cells[Math.floor(Math.random() * cells.length)]; const pos = cellCenter(robber.cell); if (!pos) return;
  if (!robberEl) {
    robberEl = document.createElement("button"); robberEl.className = "robber-sprite"; robberEl.setAttribute("aria-label", "Sneaky Sam"); robberEl.innerHTML = portrait("sam", { size: 64 });
    robberEl.addEventListener("pointerdown", (e) => { e.stopPropagation(); robber.hp -= 1; audio.play("click", 0.35, 1.6); vibrate(14); const r = robberEl.getBoundingClientRect(); floatText(r.left + r.width / 2, r.top, robber.hp > 0 ? t("ouch") : t("gotcha"), "combo"); if (robber.hp <= 0) showCaught(false); else hopRobber(); });
    $("#app").appendChild(robberEl);
  }
  robberEl.style.left = `${pos.x - 32}px`; robberEl.style.top = `${pos.y - 32}px`;
}
function robberSchedule() {
  if (!nextRobberAt) nextRobberAt = Date.now() + 7 * 60e3;
  const lost = robberTick();
  if (lost !== null) { clearRobberSprite(); toast(lost > 0 ? `${t("robberEscaped")} -${formatNumber(lost)}` : t("robberEscaped")); nextRobberAt = Date.now() + (12 + Math.random() * 4) * 60e3; }
  if (robber.active) { if (robberEl && !document.body.contains(robberEl)) robberEl = null; if (!modals.length && (Date.now() - robberHopAt > 1700 || !robberEl)) { robberHopAt = Date.now(); hopRobber(); } return; }
  if (robberDue({ step4: step4Active(), level: state.level, now: Date.now(), nextRobberAt, fireActive: fireActive(), warnLeft: warnLeft() })) { startRobber(); nextRobberAt = Date.now() + (12 + Math.random() * 4) * 60e3; audio.play("error", 0.4); robberAlert(); }
}

/* ---------- quests, goal strip, boost, lucky balloon ---------- */
const questLabel = (q) => t(`q_${q.id}`).replace("{n}", q.target);
function questsPanel() {
  ensureQuests();
  openModal("quests", { title: t("quests"), sheet: true, render: () => {
    const q = state.quests; const allDone = q.list.every((x) => x.claimed);
    return { html: `<p class="sub">${t("questsReset")} <span data-reset>${mmss(msToTomorrow())}</span></p><div class="scroll">${q.list.map((x, i) => {
      const def = QUEST_TYPES[x.id]; const done = x.progress >= x.target;
      return `<div class="row ${x.claimed ? "dim" : ""}">${icon(def.icon)}<div class="row-main"><b>${questLabel(x)}</b><div class="xp"><div style="width:${(x.progress / x.target) * 100}%"></div></div><small>${x.progress} / ${x.target} · ${def.reward.gems ? `${icon("gem")} ${def.reward.gems}` : `${icon("coin")} ${def.reward.coins}`}</small></div>
        <button class="buy" data-claim-q="${i}" ${done && !x.claimed ? "" : "disabled"}>${x.claimed ? "✓" : t("claim")}</button></div>`;
    }).join("")}
      <div class="row chest ${q.bonusClaimed ? "dim" : ""}"><span class="bicon chest"></span><div class="row-main"><b>${t("questChest")}</b><small>${icon("coin")} ${BONUS_CHEST.coins} ${icon("gem")} ${BONUS_CHEST.gems}</small></div>
        <button class="buy" data-claim-bonus ${allDone && !q.bonusClaimed ? "" : "disabled"}>${q.bonusClaimed ? "✓" : t("claim")}</button></div></div>`,
      bind: (body) => {
        body.querySelectorAll("[data-claim-q]").forEach((b) => b.addEventListener("click", () => { if (claimQuest(Number(b.dataset.claimQ))) repaintModals(); }));
        body.querySelector("[data-claim-bonus]").addEventListener("click", () => { if (claimQuestBonus()) repaintModals(); });
      } };
  } });
}

function nextGoal() {
  if (step4Active()) return { text: t("guideStep4"), go: "", hot: true };
  if (robber.active) return { text: `${t("robberGoal")} ${mmss(robberLeft())}`, go: "robber", hot: true };
  if (fireActive()) { const left = fireLeft(); return { text: `${t("fireGoal")} ${mmss(left)}`, go: "fire", hot: true }; }
  if (!state.levelRun) { const guide = guideText(); if (guide) return { text: guide, go: state.guide.step === 2 ? "orders" : "", hot: true }; }
  if (state.coins < spawnCost() && freeCell() >= 0 && !state.levelRun) return { text: t("goalBroke"), go: "", hot: true };
  if (questsClaimable()) return { text: t("goalClaim"), go: "quests", hot: true };
  if (state.orders.some(orderReady)) return { text: t("goalDeliver"), go: "orders", hot: true };
  if (townReadyCount()) return { text: t("goalTown"), go: "town", hot: true };
  if (warnLeft() > 0) return { text: t("goalDefend"), go: "event", hot: true };
  if (trophiesClaimable()) return { text: t("goalTrophy"), go: "trophies", hot: true };
  if (!state.stats.merges) return { text: t("hint"), go: "", hot: false };
  if (Date.now() - state.lastGift >= giftCooldown() && freeCell() >= 0) return { text: t("goalGift"), go: "gift", hot: false };
  if (canRebirth()) return { text: t("goalReopen"), go: "rebirth", hot: false };
  const q = state.quests.list.filter((x) => !x.claimed).sort((a, b) => b.progress / b.target - a.progress / a.target)[0];
  if (q) return { text: `${questLabel(q)} (${q.progress}/${q.target})`, go: "quests", hot: false };
  return { text: t("goalSpawn"), go: "", hot: false };
}
const GO = { robber: () => robberAlert(), fire: () => fireAlert(), trophies: () => trophiesPanel(), rebirth: () => rebirthPanel(), gift: () => claimGift(), quests: () => questsPanel(), orders: () => ordersPanel(), town: () => townPanel(), event: () => defendPanel() };
function updateGoal() {
  const strip = $("#goal"); if (!strip) return;
  const g = nextGoal(); if (strip.dataset.t !== g.text) { strip.dataset.t = g.text; $("#goal-text").textContent = g.text; }
  strip.dataset.go = g.go; strip.classList.toggle("hot", Boolean(g.hot));
  const sk = $("#guide-skip"); if (sk) sk.style.display = (guideActive() && !state.levelRun) || step4Active() ? "" : "none";
  updateHand();
  document.querySelector(".navrail")?.classList.toggle("early", !state.levelRun && state.stats.delivered < 3 && state.level < 3); // Upgrades and Town appear after a few deliveries
  const boost = $("#boost"); if (!boost) return;
  const left = state.boostUntil - Date.now();
  boost.style.display = left > 0 ? "" : "none"; // timer only: ad buttons never sit on the active gameplay screen
  const label = left > 0 ? `${ico("bolt")} x2 ${mmss(left)}` : ""; if (boost.dataset.t !== label) { boost.dataset.t = label; boost.innerHTML = label; }
  boost.classList.toggle("on", left > 0);
}
async function boostClick() {
  if (Date.now() < state.boostUntil && state.boostUntil - Date.now() > 8 * 60e3) return toast(t("boostMax"));
  const btn = $("#boost"); btn.disabled = true;
  if (await sdk.rewardedAd()) { startBoost(120); toast("x2 +2:00"); audio.play("levelup"); } else adFail();
  btn.disabled = false;
}

function updateGift() {
  const btn = $("#gift"); if (!btn) return;
  const total = giftCooldown(); const wait = Math.max(0, total - (Date.now() - state.lastGift));
  const ready = wait <= 0;
  btn.style.setProperty("--p", ready ? 1 : 1 - wait / total);
  btn.classList.toggle("ready", ready);
  const label = ready ? t("free") : `${Math.ceil(wait / 1000)}s`; const tag = $("#gift-t"); if (tag && tag.textContent !== label) tag.textContent = label;
}
let nextBalloonAt = 0;
function updateBalloon() {
  if (screen !== "board" || modals.length || document.querySelector(".balloon")) return;
  const now = Date.now(); if (!nextBalloonAt) nextBalloonAt = now + 25000;
  if (now >= nextBalloonAt) { spawnBalloon(); nextBalloonAt = now + (50 + Math.random() * 50) * 1000; }
}
const BALLOON_SVG = `<svg viewBox="0 0 60 84" width="64" height="90" aria-hidden="true"><path d="M30 4C50 4 56 24 50 40 46 52 36 58 30 60 24 58 14 52 10 40 4 24 10 4 30 4Z" fill="#ff5f7e" stroke="#4a1d5c" stroke-width="3" stroke-linejoin="round"/><ellipse cx="21" cy="20" rx="5" ry="9" fill="#fff" opacity=".55" transform="rotate(20 21 20)"/><path d="M30 60 26 67h8z" fill="#ff5f7e" stroke="#4a1d5c" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 67Q23 73 30 79" fill="none" stroke="#4a1d5c" stroke-width="2.5"/></svg><i class="gift-tag"></i>`;
function spawnBalloon() {
  const el = document.createElement("button"); el.className = "balloon"; el.setAttribute("aria-label", t("balloon")); el.innerHTML = BALLOON_SVG;
  const x = 12 + Math.random() * 70; el.style.left = `${x}%`; $("#fx").parentElement.appendChild(el);
  const rise = window.innerHeight + 200;
  const anim = el.animate([{ transform: "translate(0,0)" }, { transform: `translate(${(Math.random() - 0.5) * 60}px, ${-rise * 0.5}px)`, offset: 0.5 }, { transform: `translate(${(Math.random() - 0.5) * 60}px, ${-rise}px)` }], { duration: 10000, easing: "linear" });
  anim.onfinish = () => el.remove();
  el.addEventListener("pointerdown", (e) => { e.stopPropagation(); const r = el.getBoundingClientRect(); anim.cancel(); el.remove(); popBalloon(r.left + r.width / 2, r.top + r.height / 2); });
}
function popBalloon(x, y) {
  trackQuest("balloon"); state.stats.balloons += 1; audio.play("reward"); burst(x, y, { count: 14, spread: 90 });
  const roll = Math.random(); const cell = freeCell();
  if (roll < 0.2) { const gems = 1 + Math.floor(Math.random() * 2); state.gems += gems; floatText(x, y, `+${gems}`, "gem", "gem"); }
  else if (roll < 0.4 && cell >= 0) { const level = Math.max(1, Math.min(5, state.maxTier - 2)); state.board[cell] = level; hooks.renderItem(cell, true); floatText(x, y, t("freeCandy"), "combo"); }
  else if (roll < 0.5) { startBoost(30); floatText(x, y, "x2 · 0:30", "combo", "stack"); }
  else { const coins = Math.round(nominalSpawn() * 6 * coinMult()); state.coins += coins; floatText(x, y, `+${formatNumber(coins)}`, "combo"); }
  persist(); refreshHUD();
}


/* ---------- Sugarvale Quest: map, intro, level screen, story ---------- */
const diffLabel = (d) => t(`diff_${d}`);
function findValidMergePair() {
  const run = state.levelRun; if (!run) return null;
  const first = new Map();
  for (let i = 0; i < run.cells; i += 1) {
    const tier = state.board[i]; if (!tier || tier >= 8 || (FEATURES.sourPatch && isSourBlocked(run.sourCells, i))) continue;
    if (first.has(tier)) return [first.get(tier), i];
    first.set(tier, i);
  }
  return null;
}
async function maybeBetweenLevelAd(level) {
  const def = state.levelRun?.def;
  if (!FEATURES.sharedInterstitialLimiter || !def || level <= 1 || def.boss || levelsClearedThisSession < FEATURES.clearedLevelsForInterstitial) {
    track("ad_opportunity", { placement: "between_level", shown: false }); return false;
  }
  return sdk.midgameAd();
}
function dialogue(lines, onDone) {
  let i = 0;
  const entry = openModal("story", { title: t("story"), closable: false, render: () => {
    const [who, text] = lines[i]; const last = i === lines.length - 1;
    return { html: `<div class="reaction">${portrait(who, { size: 110 })}</div><b class="speaker">${SPEAKERS[who] || who}</b><p class="bubble big">${text}</p>
      <div class="two"><button class="cta neutral" data-skip>${t("skip")}</button><button class="cta" data-next>${last ? t("continue") : t("next")}</button></div>`,
      bind: (body, e) => {
        body.querySelector("[data-next]").addEventListener("click", () => { if (i < lines.length - 1) { i += 1; paintModal(e, true); } else { closeModal(e); onDone?.(); } });
        body.querySelector("[data-skip]").addEventListener("click", () => { closeModal(e); onDone?.(); });
      } };
  } });
  return entry;
}
const starRow = (n, size = "") => `<span class="mini-stars ${size}">${[0, 1, 2].map((i) => icon(i < n ? "star" : "empty-star")).join("")}</span>`;
const levelStars = (n) => state.levels.stars[String(n)] || 0;
const goalText = (def) => def.goal.map((g) => g.type === "sweeten" ? `${g.qty} ${t("questSweeten")}` : `${g.qty}× ${itemName(g.level)}`).join(" + ");

function renderMap() {
  screen = "map"; closeAllPanels();
  const total = Object.values(state.levels.stars).reduce((a, b) => a + b, 0);
  $("#ui").innerHTML = `<div class="shell map">${topbarHTML()}
    <div class="map-head"><button class="icon-button" id="map-back" aria-label="${t("back")}">${ico("back")}</button><h2>${t("modeQuest")}</h2><span class="map-stars">${icon("star")} ${total}/${TOTAL_LEVELS * 3}</span></div>
    <div class="map-scroll">${CHAPTERS.map((ch, ci) => {
      const first = ci * PER_CHAPTER + 1; const open = first <= state.levels.unlocked;
      return `<section class="chapter ${open ? "" : "locked"}"><header>${portrait(ch.hero, { size: 44 })}<div><b>${t(ch.name)}</b><small>${t("chapter")} ${ci + 1}${open ? "" : ` · ${t("locked")}`}</small></div></header>
        <div class="nodes">${Array.from({ length: PER_CHAPTER }, (_, k) => { const n = first + k; const ok = n <= state.levels.unlocked; const boss = k === PER_CHAPTER - 1;
          return `<button class="node ${ok ? "" : "off"} ${boss ? "boss" : ""} ${levelStars(n) ? "done" : ""}" data-level="${n}" ${ok ? "" : "disabled"}>${ok ? (boss ? portrait(ch.boss, { size: 38 }) : `<b>${n}</b>`) : icon("lock")}${ok ? starRow(levelStars(n)) : ""}</button>`; }).join("")}</div></section>`;
    }).join("")}</div></div>`;
  bindTop();
  $("#map-back").addEventListener("click", () => renderMenu());
  document.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => levelIntro(Number(b.dataset.level))));
  $("#ui .map-scroll").scrollTop = Math.max(0, (Math.floor((Math.min(state.levels.unlocked, TOTAL_LEVELS) - 1) / PER_CHAPTER) - 0) * 150);
  syncGameplay();
}

function levelIntro(n) {
  const ci = Math.floor((n - 1) / PER_CHAPTER); const ch = CHAPTERS[ci];
  const start = () => {
    let diff = "normal";
    openModal("levelintro", { title: `${t("level")} ${n}`, render: () => { const def = levelDef(n, diff); return {
      html: `<div class="reaction">${portrait(def.boss ? ch.boss : ch.hero, { size: 90 })}</div><p class="bubble big">${def.boss ? t("bossLine") : t("heroLine")}</p>
        <div class="goal-preview">${def.goal.map((g) => g.type === "sweeten" ? `<div class="slot ok"><span class="patch-goal-icon">${portrait(ch.boss, { size: 34 })}</span><b>${g.qty}×</b><small>${t("questSweeten")}</small></div>` : `<div class="slot ok">${sweet(g.level)}<b>${g.qty}×</b><small>${itemName(g.level)}</small></div>`).join("")}</div>
        <p class="sub">${t("spawnsLimit")}: <b>${def.spawns}</b> ${starRow(levelStars(n))}</p>
        <div class="seg diff">${Object.keys(DIFFS).map((d) => `<button data-diff="${d}" class="${d === diff ? "on" : ""}">${diffLabel(d)}<small>x${DIFFS[d].reward}</small></button>`).join("")}</div>
        <button class="cta" data-go>${t("startLevel")}</button>`,
      bind: (body, e) => {
        body.querySelectorAll("[data-diff]").forEach((b) => b.addEventListener("click", () => { diff = b.dataset.diff; audio.play("click"); paintModal(e, true); }));
        body.querySelector("[data-go]").addEventListener("click", () => { closeModal(e); enterLevel(n, diff); renderLevelScreen(); });
      } }; } });
  };
  if (n % PER_CHAPTER === 1 && !state.story.seen[`intro${ci}`]) { state.story.seen[`intro${ci}`] = true; persist(); dialogue(STORY.intro[ci], start); } else start();
}

function renderLevelScreen() {
  const run = state.levelRun; if (!run) return renderMap();
  screen = "level"; const def = run.def;
  $("#ui").innerHTML = `<div class="shell game level ${FEATURES.questHudRefresh ? "quest-hud-refresh" : ""}"><div class="board-wrap"><div class="ui-board" id="board-ui">${Array.from({ length: SIZE }, (_, i) => `<div class="ui-cell" data-index="${i}"></div>`).join("")}</div></div><div class="side">${topbarHTML()}
    <div class="levelhead"><b>${t("level")} ${run.n}</b><span class="diff-chip">${diffLabel(run.diff)}</span><span class="spawns-chip">${icon("candy")} <b id="lv-spawns"></b></span></div>
    <div class="goal-panel">${def.goal.map((g, i) => `<div class="gp ${g.type === "sweeten" ? "gp-sweeten" : ""}" id="gp${i}">${g.type === "sweeten" ? `<span class="patch-goal-icon">${portrait(CHAPTERS[def.chapter].boss, { size: 32 })}</span><span>${t("questSweeten")}</span>` : sweet(g.level, "order-item small")}<b id="gp-t${i}"></b></div>`).join("")}</div>${FEATURES.questHudRefresh ? `<div class="star-legend">${t("questStarLegend")}</div>` : ""}
    <div class="lv-hero">${portrait(def.boss ? CHAPTERS[def.chapter].boss : CHAPTERS[def.chapter].hero, { size: 72 })}<p class="bubble">${def.boss ? t("bossLine") : t("heroLine")}</p></div>
    <div class="actionbar"><button class="icon-button" id="lv-back" aria-label="${t("back")}">${ico("back")}</button><button class="primary" id="lv-spawn"></button><button class="quest-hint" id="lv-hint" ${FEATURES.questHint && adAvailable("quest_hint", Boolean(findValidMergePair())) ? "" : "hidden"}>${t("questHint")} ${icon("ad")}</button><button class="icon-button" id="lv-retry" aria-label="${t("replay")}"><span class="retry-glyph">↻</span></button></div></div</div></div>`;
  bindTop();
  $("#lv-spawn").addEventListener("click", () => (state.levelRun?.bossPending ? openBossPanel() : spawn()));
  const hintBtn = $("#lv-hint");
  if (hintBtn && !findValidMergePair()) hintBtn.hidden = true;
  hintBtn?.addEventListener("click", async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    if (await sdk.rewardedAd()) {
      const pair = findValidMergePair();
      if (pair) { clearTimeout(hintTimer); document.querySelectorAll(".ui-cell.hint").forEach((el) => el.classList.remove("hint")); pair.forEach((i) => document.querySelector(`.ui-cell[data-index="${i}"]`)?.classList.add("hint")); hintTimer = setTimeout(() => pair.forEach((i) => document.querySelector(`.ui-cell[data-index="${i}"]`)?.classList.remove("hint")), FEATURES.questHintDurationMs); }
    } else adFail();
    if (btn.isConnected) btn.disabled = false;
  });
  $("#lv-back").addEventListener("click", () => { leaveLevel(); renderMap(); });
  $("#lv-retry").addEventListener("click", () => { const { n, diff } = run; leaveLevel(); enterLevel(n, diff); renderLevelScreen(); });
  renderDomBoard(); refreshLevelHUD(); syncGameplay();
}
function refreshLevelHUD() {
  const run = state.levelRun; if (!run) return;
  const sp = $("#lv-spawns"); if (sp) sp.textContent = `${run.spawnsLeft}`;
  goalProgress(run.def.goal, state.board, run).forEach((g, i) => { const n = $(`#gp-t${i}`); const text = `${Math.min(g.have, g.qty)}/${g.qty}`; if (n && n.textContent !== text) n.textContent = text; $(`#gp${i}`)?.classList.toggle("ok", g.have >= g.qty); });
  const btn = $("#lv-spawn");
  if (btn) {
    const label = run.bossPending ? t("faceBoss") : `${t("spawn")} · ${run.spawnsLeft}`; if (btn.textContent !== label) btn.textContent = label;
    btn.disabled = run.bossPending ? Boolean(bossEntry) : run.over || run.spawnsLeft <= 0 || freeCell() < 0;
    if (run.bossPending) $("#lv-hint")?.setAttribute("hidden", ""); // no rewarded hint while the board is frozen
  }
  if (FEATURES.questPreFailOffer && !run.over && run.spawnsLeft <= FEATURES.questPreFailSpawnsLeft && !goalMet(run.def.goal, state.board, run) && !run.preFailOffered && adAvailable("quest_pre_fail")) {
    run.preFailOffered = true;
    const offer = document.createElement("div"); offer.className = "prefail-offer";
    offer.innerHTML = `<button type="button" class="prefail-watch">${t("questBonusSpawns").replace("{n}", FEATURES.questPreFailBonusSpawns)} ${icon("ad")}</button><button type="button" class="prefail-close" aria-label="${t("close")}">×</button>`;
    document.querySelector(".levelhead")?.after(offer);
    offer.querySelector(".prefail-close").addEventListener("click", () => offer.remove());
    offer.querySelector(".prefail-watch").addEventListener("click", async (event) => {
      const button = event.currentTarget; button.disabled = true;
      if (await sdk.rewardedAd() && state.levelRun === run) { run.spawnsLeft += FEATURES.questPreFailBonusSpawns; run.over = false; offer.remove(); refreshLevelHUD(); }
      else { button.disabled = false; adFail(); }
    });
  }
}
POPUPS.levelEnd = ({ win, stars, rewards, n, diff, chapterDone, left }) => {
  const ci = Math.floor((n - 1) / PER_CHAPTER); const hero = CHAPTERS[ci].hero;
  const dbl = questDoubleOffer(win ? rewards.coins : 0, { flag: FEATURES.questDoubleReward, win });
  const dblShown = dbl.visible && adAvailable("quest_double"); // logs the ad opportunity once per clear
  return popup(win ? t("levelClear") : t("levelFailed"), () => ({
    html: `<div class="reaction">${portrait(win ? hero : "monsterLemon", { size: 96, mood: win ? "happy" : "sad" })}</div>
      ${win ? `${starRow(stars, "big")}<div class="reward-line">${icon("coin")} +${formatNumber(rewards.coins)} ${rewards.gems ? `${icon("gem")} +${rewards.gems}` : ""}</div><p class="sub">${t("spawnsLeft")}: ${left}</p>${chapterDone ? `<p class="friend-up">${t("pageFound")} ${chapterDone}/5! +8 ${icon("gem")} · +3% ${t("income")}</p>` : ""}`
        : `<p class="big">${t("outOfMoves")}</p>`}
      ${dblShown && dbl.visible ? `<button class="cta ad small" data-qdouble>${icon("ad")} ${t("doubleCoins")} +${formatNumber(dbl.amount)}</button>` : ""}
      ${!win && adAvailable("quest_continue") ? `<button class="cta ad" data-cont>${icon("ad")} ${t("continueAd")}</button>` : ""}<div class="two"><button class="cta neutral" data-map>${t("map")}</button>${win && n < TOTAL_LEVELS ? `<button class="cta" data-nextlv>${t("nextLevel")}</button>` : `<button class="cta danger" data-retry>${t("replay")}</button>`}</div>`,
    bind: (body, entry) => {
      const toMap = () => { closeModal(entry); leaveLevel(); renderMap(); if (chapterDone) dialogue(STORY.outro[chapterDone - 1], () => { if (chapterDone === 5) toast(t("storyEnd")); }); };
      body.querySelector("[data-qdouble]")?.addEventListener("click", async (e) => {
        const btn = e.currentTarget; btn.disabled = true;
        const extra = dbl.settle((await sdk.rewardedAd()) === true); // nothing is paid unless the SDK reported a completed ad
        if (extra > 0) { state.coins += extra; persist(); refreshHUD(); toast(`+${formatNumber(extra)}`); btn.remove(); } else { adFail(); if (btn.isConnected) btn.disabled = false; }
      });
      body.querySelector("[data-map]").addEventListener("click", async () => { if (win) await maybeBetweenLevelAd(n); toMap(); });
      body.querySelector("[data-cont]")?.addEventListener("click", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (await sdk.rewardedAd() && state.levelRun) { state.levelRun.spawnsLeft += 5; state.levelRun.over = false; closeModal(entry); refreshLevelHUD(); } else { adFail(); btn.disabled = false; } });
      body.querySelector("[data-retry]")?.addEventListener("click", () => { closeModal(entry); leaveLevel(); enterLevel(n, diff); renderLevelScreen(); });
      body.querySelector("[data-nextlv]")?.addEventListener("click", async () => { await maybeBetweenLevelAd(n); closeModal(entry); leaveLevel(); if (chapterDone) { renderMap(); dialogue(STORY.outro[chapterDone - 1], () => levelIntro(n + 1)); } else { levelIntro(n + 1); renderMap(); } });
    } }));
};


/* ---------- late game: trophies and Grand Reopening ---------- */
function trophiesPanel() {
  // The menu's trophy badge is drawn by renderMenu, so redraw it once the panel closes.
  openModal("trophies", { title: t("trophies"), sheet: true, onClose: () => { if (screen === "menu") renderMenu(); }, render: () => ({
    html: `<div class="scroll">${TROPHY_FAMILIES.map((f) => {
      const tier = trophyTier(f); const done = tier === null; const target = done ? f.targets[2] : f.targets[tier]; const value = Math.min(f.value(), target); const can = !done && f.value() >= target;
      return `<div class="row ${done ? "dim" : ""}"><span class="ico trophy-ico"></span><div class="row-main"><b>${t(`tr_${f.id}`).replace("{n}", target)}</b><div class="xp"><div style="width:${(value / target) * 100}%"></div></div>
        <small>${formatNumber(value)} / ${formatNumber(target)} · ${starRow(done ? 3 : tier)}</small></div>
        <button class="buy" data-trophy="${f.id}" ${can ? "" : "disabled"}>${done ? "✓" : `${t("claim")}<br><small>${icon("gem")}${TROPHY_GEMS[tier]}</small>`}</button></div>`;
    }).join("")}</div>`,
    bind: (body) => body.querySelectorAll("[data-trophy]").forEach((b) => b.addEventListener("click", () => { if (claimTrophy(b.dataset.trophy)) repaintModals(); })),
  }) });
}
function rebirthPanel() {
  openModal("rebirth", { title: t("reopening"), render: () => {
    const ok = canRebirth();
    return { html: `<div class="reaction">${portrait("granny", { size: 90 })}</div><p class="bubble big">${t("reopenStory")}</p>
      <p class="reward-line"><span class="ico sparkle"></span> +${ok ? rebirthGain() : 0} <small>${t("sprinkles")}</small></p><p class="sub">${t("sprinkleEffect")}</p>
      <div class="keeps"><p><b>${t("resets")}</b> ${t("resetsList")}</p><p><b>${t("keeps")}</b> ${t("keepsList")}</p></div>
      ${ok ? "" : `<p class="friend-up">${t("needLevel")} ${REBIRTH_LEVEL}</p>`}
      <div class="two"><button class="cta neutral" data-close>${t("cancel")}</button><button class="cta" data-reopen ${ok ? "" : "disabled"}>${t("reopen")}</button></div>`,
      bind: (body, entry) => { bindClose(body, entry); body.querySelector("[data-reopen]").addEventListener("click", () => { closeAllPanels(); if (rebirth()) renderCurrent(); }); } };
  } });
}
POPUPS.rebirthed = ({ gain, total }) => popup(t("reopened"), () => ({ html: `<div class="reaction">${portrait("granny", { size: 100 })}</div><p class="reward-line"><span class="ico sparkle"></span> +${gain}</p><p class="big">${t("sprinkles")}: ${total} · +${Math.round(total * SPRINKLE_BONUS * 100)}% ${t("income")}</p>${done(t("continue"))}`, bind: bindClose }));


/* ---------- desktop order card (hidden on portrait via CSS) ---------- */
let ocHtml = "";
function renderOrderCard() {
  const host = $("#oc"); if (!host || screen !== "board") return;
  ensureOrders(); const order = state.orders[state.orderIndex]; const ready = orderReady(order); const c = CUSTOMERS[order.who];
  const html = `<div class="oc-head"><button data-oc="-1" aria-label="${t("prev")}">‹</button><b>${t("orders")} ${state.orderIndex + 1}/${state.orders.length}</b><button data-oc="1" aria-label="${t("next")}">›</button></div>
    <div class="oc-body">${portrait(c.id, { size: 54 })}<div class="oc-text"><b>${c.name}</b><div class="oc-items">${order.items.map((i) => { const have = Math.min(i.qty, state.board.filter((l) => l === i.level).length); return `<span class="oc-item ${have >= i.qty ? "ok" : ""}">${sweet(i.level, "order-item small")}<small>${have}/${i.qty}</small></span>`; }).join("")}</div></div></div>
    <button class="cta oc-go" data-oc-go ${ready ? "" : "disabled"}>${t("deliver")} · ${icon("coin")} ${formatNumber(orderPayout(order).coins)}</button>`;
  if (html === ocHtml) return; ocHtml = html; host.innerHTML = html;
  host.querySelectorAll("[data-oc]").forEach((b) => b.addEventListener("click", () => { state.orderIndex = (state.orderIndex + Number(b.dataset.oc) + state.orders.length) % state.orders.length; audio.play("click"); renderOrderCard(); }));
  host.querySelector("[data-oc-go]").addEventListener("click", () => { deliverOrder(state.orderIndex); renderOrderCard(); });
}

/* ---------- screens ---------- */
const topbarHTML = () => `<div class="topbar">
  <button class="settings-button" id="settings" aria-label="${t("settings")}">${ico("settings")}</button>
  <div class="chip">${icon("coin")}<span class="value" id="coins">${formatNumber(state.coins)}</span><button class="plus" id="more-coins" aria-label="${t("shop")}">+</button></div>
  <div class="chip">${icon("gem")}<span class="value" id="gems">${state.gems}</span><button class="plus" id="more-gems" aria-label="${t("shop")}">+</button></div>
</div>`;
// Optional hand-made logo: drop src/art/logo.png (or .webp) and it replaces the CSS text logo everywhere.
let LOGO_FILES = {};
try { LOGO_FILES = import.meta.glob("./art/logo.{png,webp}", { eager: true, query: "?url", import: "default" }); } catch { /* not running under Vite */ }
const LOGO_URL = Object.values(LOGO_FILES)[0];
const logoHTML = () => LOGO_URL ? `<div class="logo-lockup image"><img src="${LOGO_URL}" alt="Sweet Merge Factory" draggable="false"></div>` : `<div class="logo-lockup"><div class="logo-candy">🍭</div><div class="logo-title">Sweet Merge</div><div class="logo-subtitle">FACTORY</div></div>`;

function bindTop() {
  $("#settings").addEventListener("click", settingsPanel);
  $("#more-coins").addEventListener("click", upgradesPanel);
  $("#more-gems").addEventListener("click", shopPanel);
}

function renderLoading() {
  screen = "loading";
  $("#ui").innerHTML = `<div class="shell loading">${logoHTML()}<div class="loader-candy"></div>
    <div class="progress"><div class="bar" id="load-bar"></div></div><div class="load-text"><span id="load-msg">${t("mix1")}</span> <b id="load-pct">0%</b></div></div>`;
  syncGameplay();
}
export function setProgress(fraction) {
  const pct = Math.round(fraction * 100);
  const bar = $("#load-bar"); if (!bar) return;
  bar.style.width = `${pct}%`; $("#load-pct").textContent = `${pct}%`;
  $("#load-msg").textContent = t(["mix1", "mix2", "mix3", "mix4"][Math.min(3, Math.floor(fraction * 4))]);
}

// The menu "stage": Granny Pearl and two random customers chat; tap anyone for a new line.
let cast = [];
const speechFor = (id) => id === "granny" ? GRANNY_LINES[Math.floor(Math.random() * GRANNY_LINES.length)] : (LINES[id]?.requests?.[Math.floor(Math.random() * LINES[id].requests.length)] || CUSTOMERS.find((c) => c.id === id)?.lines[0] || "");
const nameFor = (id) => id === "granny" ? SPEAKERS.granny : CUSTOMERS.find((c) => c.id === id)?.name || id;
function castHTML() {
  const regulars = CUSTOMERS.filter((c) => !c.rich).map((c) => c.id).sort(() => Math.random() - 0.5);
  cast = [regulars[0], "granny", regulars[1]]; const first = cast[Math.floor(Math.random() * 3)];
  return `<div class="speech" id="speech"><b id="speech-name">${nameFor(first)}</b><span id="speech-text">${speechFor(first)}</span></div>
    <div class="cast">${cast.map((id, i) => `<button class="cast-member cm${i}" data-cast="${id}" aria-label="${nameFor(id)}">${portrait(id, { size: 160 })}</button>`).join("")}</div>`;
}
function bindCast() {
  document.querySelectorAll("[data-cast]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.cast; audio.play("click", 0.3, 1.2 + Math.random() * 0.3);
    $("#speech-name").textContent = nameFor(id); $("#speech-text").textContent = speechFor(id);
    b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop");
  }));
}
// Straight onto the board: no story or guide popups. The goal strip and an animated hand teach the first merge.
function startFactory() {
  renderBoardScreen();
  if (!state.seenIntro) { state.seenIntro = true; persist(); }
  if (guideActive() && !state.guide.welcomed) { state.guide.welcomed = true; persist(); }
}
function skipGuide() {
  if (step4Active()) { const info = endStep4(); track("tutorial_step_4_skipped", { seconds: info.seconds, ms: info.ms }); hooks.layout(); paintStep4(); return; }
  if (!guideActive()) return; track("tutorial_skipped", { step: state.guide.step + 1 }); state.guide.done = true; persist(); removeHand(); refreshHUD(); }
let hand = null;
function removeHand() { hand?.anim?.cancel(); hand?.el.remove(); hand = null; }
// Animated "drag this onto that" hand while the guide waits for the first merge.
function updateHand() {
  const want = screen === "board" && guideActive() && state.guide.step === 0 && !state.levelRun && !modals.length && !drag;
  if (!want) { if (hand) removeHand(); return; }
  if (hand) return;
  const seen = new Map(); let pair = null;
  for (let i = 0; i < unlockedCells() && !pair; i += 1) { const lv = state.board[i]; if (!lv || lv >= 8) continue; if (seen.has(lv)) pair = [seen.get(lv), i]; else seen.set(lv, i); }
  if (!pair) return;
  const a = document.querySelector(`.ui-cell[data-index="${pair[0]}"]`)?.getBoundingClientRect(); const b = document.querySelector(`.ui-cell[data-index="${pair[1]}"]`)?.getBoundingClientRect();
  if (!a || !b) return;
  const el = document.createElement("div"); el.className = "guide-hand"; el.setAttribute("aria-hidden", "true"); el.textContent = "👆";
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = b.left + b.width / 2, by = b.top + b.height / 2;
  document.body.appendChild(el);
  const anim = el.animate([{ transform: `translate(${ax}px, ${ay}px) scale(1)`, opacity: 0 }, { transform: `translate(${ax}px, ${ay}px) scale(.85)`, opacity: 1, offset: .15 }, { transform: `translate(${bx}px, ${by}px) scale(.85)`, opacity: 1, offset: .75 }, { transform: `translate(${bx}px, ${by}px) scale(1)`, opacity: 0 }], { duration: 1800, iterations: Infinity, easing: "ease-in-out" });
  hand = { el, anim };
}
function renderMenu() {
  screen = "menu"; removeHand();
  $("#ui").innerHTML = `<div class="shell menu">${topbarHTML()}${logoHTML()}<div class="stage">${castHTML()}<div class="town-art" aria-hidden="true">${Object.keys(BUILDINGS).map((k) => `<span class="town-pic ${k} ${buildingLevel(k) ? "" : "gray"}"></span>`).join("")}</div><div class="restored">${t("restored")}: <b>${restoredPercent()}%</b></div></div>
    <button class="play-cta" id="play">${t("play")}<small>${t("modeFactory")}</small></button>
    <button class="quest-cta" id="quest">${ico("scroll")}<span>${t("modeQuest")}</span><small>${t("pages")} ${state.story.pages}/5</small></button>
    <div class="cards"><button class="card" id="m-shop">${ico("shop")}<span>${t("shop")}</span></button>
      <button class="card" id="m-daily"><span class="ico giftc"></span><span>${t("daily")}</span>${dailyAvailable() ? `<i class="badge">!</i>` : ""}</button>
      <button class="card" id="m-trophies"><span class="ico trophy-ico"></span><span>${t("trophies")}</span>${trophiesClaimable() ? `<i class="badge">${trophiesClaimable()}</i>` : ""}</button>
      <button class="card" id="m-settings">${ico("settings")}<span>${t("settings")}</span></button></div>
    <div class="menu-level">${t("level")} ${state.level}${state.prestige.sprinkles ? ` · <span class="ico sparkle"></span> ${state.prestige.sprinkles}` : ""}</div></div>`;
  bindTop();
  $("#play").addEventListener("click", () => { audio.play("click"); startFactory(); });
  bindCast();
  $("#quest").addEventListener("click", () => { audio.play("click"); renderMap(); });
  $("#m-shop").addEventListener("click", shopPanel);
  $("#m-daily").addEventListener("click", dailyPanel);
  $("#m-trophies").addEventListener("click", trophiesPanel);
  $("#m-settings").addEventListener("click", settingsPanel);
  syncGameplay();
}

const readyOrders = () => state.orders.filter(orderReady).length;
function renderBoardScreen() {
  screen = "board"; ensureOrders();
  $("#ui").innerHTML = `<div class="shell game"><div class="board-wrap"><div class="ui-board" id="board-ui" aria-label="5 by 6 merge board">${Array.from({ length: SIZE }, (_, i) => `<div class="ui-cell" data-index="${i}"></div>`).join("")}</div></div><div class="side">${topbarHTML()}
    <div class="levelbar"><span>${t("level")} <b id="lvl">${state.level}</b></span><div class="xp"><div id="xpfill"></div></div><span>${icon("star")}<b id="stars">${state.stars}</b></span><div class="income-chip"><span class="ico bolt"></span> <b id="income">x${coinMult().toFixed(2)}</b><small>${t("coinsLabel")}</small></div></div>
    <button class="warn-banner" id="event-banner" style="display:none"><span id="ev-face"></span><b id="ev-text"></b><span class="defend-pill">${t("defend")}</span></button>
    <div class="side-logo">${logoHTML()}</div><div class="order-card" id="oc"></div>
    <div class="goal-row"><button class="goal-strip" id="goal"><span class="ico scroll goal-icon"></span><span id="goal-text"></span></button><button class="guide-skip" id="guide-skip" style="display:none">${t("guideSkip")}</button><span class="boost-btn on" id="boost" style="display:none"></span></div>
    <div class="actionbar"><button class="icon-button" id="home" aria-label="${t("back")}">${ico("back")}</button><button class="primary" id="spawn"></button><div class="sell-zone" id="sell-zone"><span class="icon coin"></span><span>${t("sell")} <b id="sell-val"></b></span></div>
      <button class="gift-btn" id="gift" aria-label="${t("gift")}"><span class="ico giftc"></span><small id="gift-t"></small></button></div>
    <nav class="navrail"><button class="nav-button" id="n-shop">${ico("shop")}<span>${t("shop")}</span></button><button class="nav-button" id="n-up">${ico("build")}<span>${t("upgrades")}</span></button><button class="nav-button" id="n-town">${ico("town")}<span>${t("town")}</span><i class="badge" id="town-badge"></i></button>
      <button class="nav-button" id="n-orders">${ico("quests")}<span>${t("orders")}</span><i class="badge" id="order-badge"></i></button></nav></div></div>`;
  bindTop();
  $("#spawn").addEventListener("click", spawn);
  $("#guide-skip").addEventListener("click", skipGuide);
  $("#gift").addEventListener("click", claimGift);
  $("#home").addEventListener("click", () => { closeAllPanels(); renderMenu(); });
  $("#n-shop").addEventListener("click", shopPanel);
  $("#n-up").addEventListener("click", upgradesPanel);
  $("#n-orders").addEventListener("click", ordersPanel);
  $("#n-town").addEventListener("click", townPanel);
  $("#event-banner").addEventListener("click", defendPanel);
  $("#goal").addEventListener("click", () => { const go = $("#goal").dataset.go; if (go) GO[go](); });
  ocHtml = ""; renderDomBoard(); refreshHUD(); syncGameplay();
}
const renderCurrent = () => { if (screen === "board") renderBoardScreen(); else if (screen === "menu") renderMenu(); else if (screen === "map") renderMap(); else if (screen === "level") renderLevelScreen(); };

/* ---------- Quest boss fight (flag bossInput): defenders deal at most a share, the rest needs taps ---------- */
let boss = null; let bossTimer = null; let bossEntry = null; let bossPhase = "setup";
const stopBossTimer = () => { clearInterval(bossTimer); bossTimer = null; };
const bossName = (b) => bossTitle(b.chapter) || t(CHAPTERS[b.chapter].boss);
function openBossPanel() {
  const run = state.levelRun; if (!run?.bossPending || bossEntry) return;
  boss = bossFightFor(run); const resume = boss.time > 0 || boss.taps > 0; bossPhase = resume ? "fight" : "setup";
  bossEntry = openModal("boss", { title: t("bossFight"), closable: false, render: bossView, onClose: () => { stopBossTimer(); bossEntry = null; boss = null; bossPhase = "setup"; syncGameplay(); if (screen === "level") refreshLevelHUD(); } });
  if (resume) { trackBossResume(boss); startBossTimer(); }
  refreshLevelHUD();
}
const bossCard = (size) => `<div class="monster-card"><div class="monster big-m">${portrait(CHAPTERS[boss.chapter].boss, { size })}</div><b>${bossName(boss)}</b><span>HP ${boss.maxHp}</span></div>`;
function bossView() {
  if (!boss) return { html: "" };
  const rows = defenderRows(boss);
  if (bossPhase === "fight") {
    return { html: `<b class="boss-head">${bossName(boss)}</b><p class="sub" id="boss-hint">${t("bossTapHint")}</p>
      <button class="monster-tap boss-tap" id="boss-tap" aria-label="${bossName(boss)}"><span class="monster big-m">${portrait(CHAPTERS[boss.chapter].boss, { size: 96 })}</span></button>
      <div class="hpbar"><div id="boss-hp"></div><b id="boss-hp-text"></b></div>
      <div class="tapbar" aria-hidden="true"><div id="boss-tapfill"></div></div>
      <div class="squad fight">${rows.map((r, i) => `<div class="def on">${sweet(r.level, "order-item small")}<small><span id="boss-d${i}">0</span>${r.mult > 1 ? " ×2" : ""}</small></div>`).join("")}</div>
      <button class="cta neutral" data-retreat>${t("retreat")}</button>`,
      bind: (body) => {
        body.querySelector("#boss-tap").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (!boss || boss.done) return; tapBoss(boss); audio.play("click", 0.2); const el = e.currentTarget; el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); updateBossFight(); if (boss.done) winBossFight(); });
        body.querySelector("[data-retreat]").addEventListener("click", retreatBossFight);
        updateBossFight();
      } };
  }
  return { html: `${bossCard(96)}${boss.weak ? `<span class="weak">${t("weakTo")} ${sweet(boss.weak, "order-item small")} ×2</span>` : ""}
    <p class="sub">${t("bossRule").replace("{pct}", Math.round(FEATURES.bossDefenderShare * 100)).replace("{n}", FEATURES.bossTapsToWin)}</p>
    <div class="squad">${rows.map((r) => `<div class="def on">${sweet(r.level, "order-item small")}<small>⚔ ${r.dps}/s${r.mult > 1 ? " ×2" : ""}</small></div>`).join("")}</div>
    <div class="two"><button class="cta neutral" data-retreat>${t("retreat")}</button><button class="cta danger" data-start>${t("startBattle")}</button></div>`,
    bind: (body) => {
      body.querySelector("[data-retreat]").addEventListener("click", retreatBossFight);
      body.querySelector("[data-start]").addEventListener("click", () => { bossPhase = "fight"; trackBossStart(boss); paintModal(bossEntry, true); syncGameplay(); startBossTimer(); });
    } };
}
function startBossTimer() {
  stopBossTimer(); let last = performance.now();
  bossTimer = setInterval(() => { if (!boss || !state.levelRun?.bossPending) return retreatBossFight(); const now = performance.now(); stepBoss(boss, Math.min(0.25, (now - last) / 1000)); last = now; updateBossFight(); if (boss.done) winBossFight(); }, 100);
}
function updateBossFight() {
  if (!boss) return;
  const hp = document.getElementById("boss-hp"); if (hp) hp.style.width = `${(bossHpLeft(boss) / boss.maxHp) * 100}%`;
  const tx = document.getElementById("boss-hp-text"); if (tx) tx.textContent = `${Math.ceil(bossHpLeft(boss))} / ${boss.maxHp}`;
  const fill = document.getElementById("boss-tapfill"); if (fill) fill.style.width = `${bossTapProgress(boss) * 100}%`;
  const cue = bossCueOn(boss); const hint = document.getElementById("boss-hint");
  if (hint) { const text = cue ? t("bossTapNow") : t("bossTapHint"); if (hint.textContent !== text) hint.textContent = text; hint.classList.toggle("boss-cue", cue); }
  document.getElementById("boss-tap")?.classList.toggle("cue", cue);
  boss.defenders.forEach((d, i) => { const n = document.getElementById(`boss-d${i}`); if (n) n.textContent = Math.round(d.dealt); });
}
function retreatBossFight() { if (!bossEntry) return; if (boss) retreatBoss(state.levelRun, boss); closeModal(bossEntry); }
function winBossFight() { const b = boss; const entry = bossEntry; stopBossTimer(); audio.play("levelup"); closeModal(entry); bossWon(b); }

/* ---------- tutorial step 4: sweeten one sour patch (session-only, never saved) ---------- */
let step4Phase = null; // null | "armed" (Guide complete popup queued) | "ready" (popup dismissed, waiting for a clear board)
let freshGuideSession = false; // the guide was started in this session, so this is not a returning player
const step4Blocked = (i) => fire.cells.has(i);
function dropStep4(reason) {
  const info = endStep4(); if (!info) return;
  track("tutorial_step_4_dropped", { reason, seconds: info.seconds }); hooks.layout(); if (screen === "board") paintStep4();
}
function paintStep4() {
  document.querySelectorAll(".ui-cell.tut-target, .ui-cell.tut-partner, .ui-cell.tut-patch").forEach((c) => c.classList.remove("tut-target", "tut-partner", "tut-patch"));
  if (!step4Active() || screen !== "board") return;
  document.querySelector(`.ui-cell[data-index="${step4Cell()}"]`)?.classList.add("tut-patch");
  const { dests, partners } = step4Targets(state.board, unlockedCells(), step4Cell(), { isBlocked: step4Blocked });
  for (const i of dests) document.querySelector(`.ui-cell[data-index="${i}"]`)?.classList.add("tut-target");
  for (const i of partners) document.querySelector(`.ui-cell[data-index="${i}"]`)?.classList.add("tut-partner");
}
function updateStep4() {
  if (step4Active()) {
    if (state.levelRun || screen !== "board") return dropStep4("left_factory");
    if (Date.now() - step4Info().shownAt > FEATURES.tutorialStep4TimeoutMs) return dropStep4("timeout");
    releaseStep4IfBlocked();
    return paintStep4();
  }
  if (step4Phase !== "ready") return;
  if (screen !== "board" || state.levelRun) { step4Phase = null; return track("tutorial_step_4_dropped", { reason: "left_factory", seconds: 0 }); }
  if (!step4MayStart({ screen, inQuest: Boolean(state.levelRun), modalCount: modals.length, queued: popupQueue.length, popupOpen })) return;
  step4Phase = null;
  const pick = pickStep4Patch(state.board, unlockedCells(), { isBlocked: step4Blocked });
  if (!pick) return track("tutorial_step_4_dropped", { reason: "no_valid_merge", seconds: 0 });
  startStep4(pick, CHAPTERS[0].boss); track("tutorial_step_4_shown", { cell: pick.cell, weakness: pick.weakness, pair: pick.pair });
  hooks.layout(); paintStep4();
}

let lastPanelCheck = 0;
export function refreshHUD() {
  const reward = advanceGuide(); if (reward) showPopup("guideDone", reward);
  if (canArmStep4({ reward, freshGuideSession, inQuest: Boolean(state.levelRun) }) && screen === "board") step4Phase = "armed";
  updateStep4();
  const set = (id, value) => { const node = $(id); if (node && node.textContent !== String(value)) node.textContent = value; };
  set("#coins", formatNumber(state.coins)); set("#gems", state.gems);
  if (screen === "level") refreshLevelHUD();
  if (screen === "board") {
    set("#stars", state.stars); set("#lvl", state.level); set("#income", `x${coinMult().toFixed(2)}`);
    const fill = $("#xpfill"); if (fill) fill.style.width = `${(state.xp / xpNeeded()) * 100}%`;
    const spawnButton = $("#spawn");
    if (spawnButton) {
      const label = freeCell() >= 0 ? `${t("spawn")} · ${spawnCost() || t("free")}` : t("spawnFull"); if (spawnButton.textContent !== label) spawnButton.textContent = label;
      spawnButton.disabled = state.coins < spawnCost() || freeCell() < 0;
    }
    const tr = townReadyCount(); const tb = $("#town-badge"); if (tb) { tb.textContent = tr; tb.style.display = tr ? "grid" : "none"; }
    const n = readyOrders(); const badge = $("#order-badge"); if (badge) { badge.textContent = n; badge.style.display = n ? "grid" : "none"; }
  }
  if (ensureQuests()) persist();
  updateEventBanner(); updateBoardHints(); updateGoal(); updateBalloon(); updateGift(); renderOrderCard();
  const timer = document.querySelector("[data-adtimer]"); if (timer) timer.textContent = fmtTime(adWait() / 1000);
  const now = performance.now();
  if (modals.length && now - lastPanelCheck > 400) { lastPanelCheck = now; repaintModals(); }
}

/* ---------- board interaction: drag with ghost, tap to harvest, idle hint ---------- */
let drag = null; let lastInput = Date.now();
const cellAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(".ui-cell");
function clearDropMarks() { document.querySelectorAll(".ui-cell.drop-ok, .ui-cell.drop-swap, .ui-cell.drop-blocked").forEach((c) => c.classList.remove("drop-ok", "drop-swap", "drop-blocked")); }
function clearHint() { document.querySelectorAll(".ui-cell.hint").forEach((c) => c.classList.remove("hint")); }
function bindDrag() {
  document.addEventListener("pointerdown", (event) => {
    lastInput = Date.now(); clearHint();
    const cell = event.target.closest?.(".ui-cell"); if (!cell) return;
    if (state.levelRun?.bossPending) return; // frozen board while the boss is pending
    const index = Number(cell.dataset.index); if (fire.cells.has(index)) { douse(index); return; }
    if (!state.board[index] || cell.classList.contains("locked")) return;
    const r = cell.querySelector(".merge-icon")?.getBoundingClientRect(); const size = r ? r.width : 56;
    drag = { index, startX: event.clientX, startY: event.clientY, moved: false, ghost: null, size };
    audio.play("click", 0.2);
  });
  document.addEventListener("pointermove", (event) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8) {
      drag.moved = true;
      const g = document.createElement("div"); g.className = `drag-ghost merge-${state.board[drag.index]}`; g.style.width = g.style.height = `${drag.size}px`;
      document.body.appendChild(g); drag.ghost = g;
      document.querySelector(`.ui-cell[data-index="${drag.index}"]`)?.classList.add("src");
      if (screen === "board") { document.querySelector(".actionbar")?.classList.add("selling"); const sv = $("#sell-val"); if (sv) sv.textContent = `+${formatNumber(sellValue(state.board[drag.index]))}`; }
    }
    if (!drag.moved) return;
    drag.ghost.style.left = `${event.clientX}px`; drag.ghost.style.top = `${event.clientY}px`;
    clearDropMarks();
    const overSell = screen === "board" && document.elementFromPoint(event.clientX, event.clientY)?.closest?.("#sell-zone"); $("#sell-zone")?.classList.toggle("hot", Boolean(overSell));
    const over = cellAt(event.clientX, event.clientY);
    if (over && !over.classList.contains("locked")) {
      const to = Number(over.dataset.index); const lv = state.board[drag.index]; const tv = state.board[to];
      if (to !== drag.index) {
        if ((FEATURES.sourPatch && state.levelRun && isSourBlocked(state.levelRun.sourCells, to)) || (step4Active() && to === step4Cell())) over.classList.add("drop-blocked");
        else over.classList.add(!tv || (tv === lv && lv < 8) ? "drop-ok" : "drop-swap");
      }
    }
  });
  const release = (event, apply) => {
    if (!drag) return;
    const d = drag; drag = null;
    const onSell = apply && d.moved && screen === "board" && Boolean(document.elementFromPoint(event.clientX, event.clientY)?.closest?.("#sell-zone")); // must be read before the zone hides
    clearDropMarks(); d.ghost?.remove(); document.querySelector(".actionbar")?.classList.remove("selling"); $("#sell-zone")?.classList.remove("hot");
    document.querySelector(`.ui-cell[data-index="${d.index}"]`)?.classList.remove("src");
    if (!apply) return;
    if (!d.moved) { if (screen === "board") { const pos = cellCenter(d.index); if (pos) floatText(pos.x, pos.y - 10, `${itemName(state.board[d.index])}: ${t("sell")} ${formatNumber(sellValue(state.board[d.index]))}`); } return; }
    if (onSell) { sellCandy(d.index); return; }
    const target = cellAt(event.clientX, event.clientY);
    if (target) mergeOrSwap(d.index, Number(target.dataset.index));
  };
  document.addEventListener("pointerup", (event) => release(event, true));
  document.addEventListener("pointercancel", (event) => release(event, false));
}
// Called from the 500ms HUD tick: mark harvestable candies and hint a merge after a few idle seconds.
function updateBoardHints() {
  if (screen !== "board" && screen !== "level") return;
  if (modals.length || drag || state.levelRun?.bossPending || Date.now() - lastInput < 6000 || document.querySelector(".ui-cell.hint")) return;
  const seen = new Map();
  for (let i = 0; i < unlockedCells(); i += 1) {
    if (FEATURES.sourPatch && state.levelRun && isSourBlocked(state.levelRun.sourCells, i)) continue;
    const lv = state.board[i]; if (!lv || lv >= 8) continue;
    if (seen.has(lv)) { document.querySelector(`.ui-cell[data-index="${seen.get(lv)}"]`)?.classList.add("hint"); document.querySelector(`.ui-cell[data-index="${i}"]`)?.classList.add("hint"); return; }
    seen.set(lv, i);
  }
}

/* ---------- boot ---------- */
export function initUi(board) {
  hooks.renderItem = (index, pulse) => { board.renderItem(index, pulse); renderDomCell(index, pulse); };
  hooks.refresh = refreshHUD; hooks.toast = toast; hooks.popup = showPopup; hooks.layout = () => { if (screen === "board" || screen === "level") renderDomBoard(); };
  hooks.bossPending = () => setTimeout(() => { if (state.levelRun?.bossPending && !modals.length) openBossPanel(); }, 600);
  hooks.patchCleared = (cell) => {
    const node = document.querySelector(`.ui-cell[data-index="${cell}"]`); if (!node) return;
    paintStep4(); node.classList.add("patch-clearing"); setTimeout(() => { node.classList.remove("patch-clearing"); renderDomCell(cell); }, 350);
  };
  bindDrag();
  window.addEventListener("pagehide", () => { const info = step4Info(); if (info) track("tutorial_step_4_dropped", { reason: "reload", seconds: info.seconds }); });
}
export function startLoading() { renderLoading(); }
export function showMenu() {
  if (!state.settings.lang) state.settings.lang = detectLang();
  setLang(state.settings.lang); document.documentElement.lang = state.settings.lang;
  audio.configure(state.settings); setHaptics(state.settings.haptics !== false);
  freshGuideSession = guideActive() && state.guide.step === 0 && !state.levelRun; // returning players with guide progress never get step 4
  if (!state.seenIntro && guideActive() && !state.levelRun) startFactory(); else renderMenu();
  persist();
  nextPopup();
}
// Music may only start after a user gesture.
// iOS only unlocks audio from click/touchend, so try on each until the music is allowed to start.
["pointerdown", "touchend", "click"].forEach((ev) => document.addEventListener(ev, () => audio.syncMusic(), { passive: true }));
