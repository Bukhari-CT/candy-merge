import { sdk } from "./sdk.js";
import { LINES } from "./lines.js";
import { FEATURES } from "./features.js";
import { findFreeCell } from "./sour-patch-rules.js";
import { step4Blocked } from "./tutorial-patch.js";

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const COLS = 5;
export const ROWS = 6;
export const SIZE = COLS * ROWS;
export const MAX_LEVEL = 8;
export const STORAGE_KEY = "sweet-merge-babylon-v1";
export const SAVE_VERSION = 2;
export const START_BOARD = [1, 1, 1, 2, 2, 3, ...Array(SIZE - 6).fill(0)];
// Board rows unlock with player level: [level, cells available]. Locked cells stay empty.
export const CELL_TIERS = [[1, 15], [4, 20], [7, 25], [10, 30]];
const tierCells = (level) => CELL_TIERS.filter(([lv]) => level >= lv).pop()[1];
// During a Quest level the level's own board size applies; with an explicit level it is the pure Factory table.
export const unlockedCells = (level) => (level === undefined ? (state.levelRun ? state.levelRun.cells : tierCells(state.level)) : tierCells(level));
// The transient tutorial patch (null unless step 4 is live) blocks spawns like a Phase 2 patch does.
const blockedCells = () => { const run = FEATURES.sourPatch ? state.levelRun?.sourCells : null; const tut = step4Blocked(); return tut ? { ...run, ...tut } : run; };
export const freeCell = () => findFreeCell(state.board, unlockedCells(), blockedCells());
export const cellUnlockLevel = (index) => CELL_TIERS.find(([, cells]) => index < cells)[0];
// Highest candy tier customers will ask for at a given player level.
export const orderTierCap = (level = state.level) => clamp(2 + Math.floor(level / 2), 2, 6);
export const unlocksAt = (level) => {
  const list = [];
  const cells = unlockedCells(level) - unlockedCells(level - 1);
  if (cells > 0) list.push({ key: "unlockCells", n: cells });
  for (const def of Object.values(UPGRADES)) if (def.unlock === level && level > 1) list.push({ key: "unlockUpgrade", name: def.name });
  if (orderTierCap(level) > orderTierCap(level - 1)) list.push({ key: "unlockTier", n: orderTierCap(level) });
  return list;
};
export const AD_COOLDOWN_MS = 3 * 60 * 1000;
export const GIFT_COOLDOWN_MS = 120 * 1000;
export const formatNumber = (value) => value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : value >= 10000 ? `${(value / 1000).toFixed(1)}k` : Math.floor(value).toString();

export const UPGRADES = {
  income: { icon: "stack", unlock: 1, max: 10, price: (lv) => Math.round(60 * 1.5 ** lv), value: (lv) => 1 + lv * 0.05, fmt: (v) => `x${v.toFixed(2)}`, name: "income", desc: "incomeDesc" },
  spawn: { icon: "candy", unlock: 2, max: 10, price: (lv) => Math.round(80 * 1.7 ** lv), value: (lv) => 1 - lv * 0.05, fmt: (v) => `-${Math.round((1 - v) * 100)}%`, name: "spawnUp", desc: "spawnDesc" },
  shield: { icon: "heart", unlock: 3, max: 15, price: (lv) => Math.round(120 * 1.55 ** lv), value: (lv) => 1 + lv * 0.15, fmt: (v) => `x${v.toFixed(2)}`, name: "shield", desc: "shieldDesc" },
  luck: { icon: "star", unlock: 5, max: 10, price: (lv) => Math.round(100 * 1.8 ** lv), value: (lv) => Math.min(0.7, 0.2 + lv * 0.05), fmt: (v) => `${Math.round(v * 100)}%`, name: "luck", desc: "luckDesc" },
};
export const DAILY = [{ coins: 100 }, { coins: 150 }, { coins: 200, gems: 2 }, { coins: 300 }, { coins: 400, gems: 3 }, { coins: 600 }, { coins: 800, gems: 10 }];

export const CUSTOMERS = [
  { id: "barry", name: "Barry", lines: ["Hi! I'm Barry. A Sour Monster ate my breakfast. Got something sweet?", "You're quick! Sugarvale hasn't smelled this good in years.", "Granny Pearl would be proud of you. You work just like her!", "I told the whole street about you. You're Sugarvale's hero!"], thanks: ["Yum! That hit the spot!", "Granny's recipes taste even better with your touch."] },
  { id: "mia", name: "Mia", lines: ["Hello! I run the bakery on Bakery Lane. Business has been sour lately.", "Your candy is the only thing my customers talk about now.", "I'm saving you the first slice of everything I bake. Deal?", "My ovens, my flour, my heart: all yours, friend."], thanks: ["Sweet as sugar! Thank you!", "I'll put this on the best shelf."] },
  { id: "finn", name: "Finn", lines: ["Psst. The monsters hate sugar. Can you spare some?", "I've been tracking sour trails around the old mill. Odd ones.", "The trails all lead to one place. The Sour King's hideout.", "When the time comes, I'll be right behind you."], thanks: ["Perfect. Keep this quiet, okay?", "That'll keep the sour ones away."] },
  { id: "pip", name: "Pip", lines: ["I'm Pip, the fair organizer. We need treats for the stalls!", "The fair lights flickered when your candy arrived. Magic!", "Everyone cheered when your order came in. Cheered!", "Pip's Fair has a new banner: your name, in lights!"], thanks: ["Fantastic! The crowd will love it!", "Right on time. Ticket's on me!"] },
  { id: "fred", name: "Fred", lines: ["Ribbit. Gloomy day. Something sweet would help.", "Ribbit! The pond looks a little bluer already.", "Ribbit ribbit! I learned a new song just for you.", "Fred's pond is the happiest place in town. Thanks to you."], thanks: ["Ribbit! Delicious!", "That made my whole lily pad shine."] },
  { id: "lola", name: "Lola", lines: ["Roar! I'm Lola, the town crier. News: the factory smells amazing again!", "I told everyone on Bakery Lane about your candy. Roar-some!", "My mane has never been this shiny. Must be the sugar.", "Lola's Crier Service: free advertising for you, forever!"], thanks: ["Roar-tastic!", "That's the best I've had all week."] },
  { id: "otto", name: "Otto", lines: ["Hoo! I'm Otto. I work the night shift and I'm always hungry.", "Hoo-ray! Your candy keeps me awake. Mostly.", "I've been watching the sour trails from the roof. Be careful.", "Hoo knew? You're a legend in the night shift."], thanks: ["Hoo! Delicious!", "Just what the night needed."] },
  { id: "ruby", name: "Ruby", lines: ["Meow. I'm Ruby. I only eat candy that's perfectly round.", "Fine. Your candy is acceptable. Better than acceptable.", "I may have purred a little. Don't tell anyone.", "Ruby's seal of approval: five whiskers out of five."], thanks: ["Purr-fect.", "Hm. I'll allow it."] },
  { id: "max", name: "Max", lines: ["Squeak! I'm Max. I live in the factory walls. Hope that's okay!", "I found some old sugar in the pipes. Want it? No? Okay.", "The other mice voted you best factory owner ever!", "Squeak! You're stuck with me now. I'm family."], thanks: ["Squeak squeak! Yum!", "Tiny bites, big smile."] },
  { id: "baron", name: "Baron Bonbon", rich: true, lines: ["Baron Bonbon, at your service. I buy only the finest sweets, and I tip generously.", "Splendid. The best candy in three counties. Keep the change.", "My monocle has never seen such shine. Another round, please.", "Consider me your patron. Money is no object, my dear friend."], thanks: ["Splendid! Here is a little something extra.", "Marvelous! Please accept this tip."] },
  { id: "truffle", name: "Lady Truffle", rich: true, lines: ["Darling, I am Lady Truffle. Only your very best candy will do, and I pay in style.", "Divine. Truly. I shall tell all of high society.", "My tiara sparkles brighter whenever I visit your factory.", "You and I, dear, we shall run this town. Tips on me!"], thanks: ["Delightful, darling! A little tip for you.", "Perfection! Do keep the extra."] },
  { id: "cathy", name: "Cathy", lines: ["I'm Cathy. Granny Pearl taught me to bake. I miss her sweets.", "These taste just like Granny's. You're keeping her recipes alive.", "I found Granny's old notebook. Some pages are missing...", "She'd be so proud of you. And so am I."], thanks: ["Granny's recipe, nailed it!", "This brings back memories. Thank you."] },
];
// Each customer has ~50 request lines; a line is never reused while it is among the last 6 orders created.
export function pickLine(id) {
  const pool = LINES[id]?.requests; if (!pool?.length) return -1;
  const recent = new Set(state.recentLines);
  const free = pool.map((_, i) => i).filter((i) => !recent.has(`${id}:${i}`));
  const idx = (free.length ? free : pool.map((_, i) => i))[Math.floor(Math.random() * (free.length || pool.length))];
  state.recentLines = [...state.recentLines, `${id}:${idx}`].slice(-6);
  return idx;
}
export function requestLine(order) {
  const c = CUSTOMERS[order.who]; const text = LINES[c.id]?.requests?.[order.line];
  return text || c.lines[Math.max(0, customerStage(order.who))];
}
let lastThanks = "";
export function thanksLine(who) {
  const c = CUSTOMERS[who]; const pool = LINES[c.id]?.thanks?.length ? LINES[c.id].thanks : c.thanks;
  const opts = pool.filter((l) => l !== lastThanks); const line = opts[Math.floor(Math.random() * opts.length)] ?? pool[0]; lastThanks = line; return line;
}
export const isRich = (who) => Boolean(CUSTOMERS[who].rich);
export const FRIEND_STAGES = [{ at: 0, bonus: 0 }, { at: 3, bonus: 0.05 }, { at: 8, bonus: 0.1 }, { at: 15, bonus: 0.2 }];
export const customerStage = (who) => { const n = state.customers[CUSTOMERS[who].id] || 0; return FRIEND_STAGES.filter((st) => n >= st.at).length - 1; };
export const friendBonus = (who) => FRIEND_STAGES[customerStage(who)].bonus;

// Sugarvale buildings: unlocked with stars (cheer), restored and upgraded with gems.
export const BUILDINGS = {
  bakery: { emoji: "🥐", stars: 3, costs: [10, 25, 60, 130, 280], max: 5, name: "bakery", desc: "bakeryDesc", value: (lv) => 1 + 0.06 * lv, fmt: (v) => `x${v.toFixed(2)}` },
  fair: { emoji: "🎡", stars: 12, costs: [15, 40, 90, 190, 400], max: 5, name: "fair", desc: "fairDesc", value: (lv) => 1 + 0.15 * lv, fmt: (v) => `x${v.toFixed(2)}` },
  park: { emoji: "🌳", stars: 40, costs: [25, 60, 130, 270, 560], max: 5, name: "park", desc: "parkDesc", value: (lv) => lv, fmt: (v) => `${Math.round(GIFT_COOLDOWN_MS * (1 - 0.15 * v) / 1000)}s` },
  lab: { emoji: "🔬", stars: 100, costs: [40, 90, 200, 420, 880], max: 5, name: "lab", desc: "labDesc", value: (lv) => lv, fmt: (v) => `x${(1 + 0.04 * v).toFixed(2)}` },
};
export const buildingLevel = (key) => state.town[key] || 0;
export const buildingPrice = (key) => { const lv = buildingLevel(key); return lv >= BUILDINGS[key].max ? null : BUILDINGS[key].costs[lv]; };
export const buildingUnlocked = (key) => state.stars >= BUILDINGS[key].stars;
export const townReadyCount = () => Object.keys(BUILDINGS).filter((k) => buildingUnlocked(k) && buildingPrice(k) !== null && state.gems >= buildingPrice(k)).length;
export const townIncomeMult = () => BUILDINGS.bakery.value(buildingLevel("bakery"));
export const townOrderMult = () => BUILDINGS.fair.value(buildingLevel("fair"));
export const giftCooldown = () => GIFT_COOLDOWN_MS * (1 - 0.15 * buildingLevel("park"));
export const giftLevel = () => (buildingLevel("park") >= 3 ? 4 : 3);
export const labMult = () => 1 + 0.04 * buildingLevel("lab");
// The first five deliveries pay 2.5x so a new player is never starved of coins.
export const orderPayout = (order) => { const rich = isRich(order.who); return { coins: Math.round(order.coins * townOrderMult() * (1 + friendBonus(order.who)) * (state.stats.delivered < 5 ? 2.5 : 1) * (rich ? 2.5 : 1)), gems: order.gems + (rich ? 2 : 0), stars: order.stars, tip: rich }; };

const defaultState = () => ({
  version: SAVE_VERSION, guide: { step: 0, done: false, welcomed: false }, coins: 60, gems: 0, stars: 0, spawns: 0, lastGift: 0, board: Array(SIZE).fill(0), orders: [], orderIndex: 0, lastSeen: Date.now(),
  town: { bakery: 0, fair: 0, park: 0, lab: 0 }, customers: {}, event: { nextAt: 0, warnUntil: 0, wins: 0, best: 0, monster: null }, levels: { unlocked: 1, stars: {} }, story: { seen: {}, pages: 0 }, levelRun: null, maxTier: 3, boostUntil: 0, stats: { merges: 0, delivered: 0, sold: 0, balloons: 0, robbers: 0 }, prestige: { sprinkles: 0, rebirths: 0, winsClaimed: 0 }, trophies: {}, recentLines: [], quests: { day: "", list: [], bonusClaimed: false }, xp: 0, level: 1, upgrades: { income: 0, spawn: 0, luck: 0, shield: 0 }, daily: { streak: 0, lastDay: "" }, adReadyAt: 0, seenIntro: false,
  settings: { sound: true, music: true, haptics: true, lang: "" },
});

const migrate = (stored) => {
  const base = defaultState();
  // Saves from before the economy rebalance start fresh but keep settings and daily streak.
  // Players who already started before the guide existed never get it (or its reward).
  const guide = stored.seenIntro && !stored.guide ? { ...base.guide, done: true } : { ...base.guide, ...stored.guide };
  if (stored.version !== SAVE_VERSION) return { ...base, guide, settings: { ...base.settings, ...stored.settings }, daily: { ...base.daily, ...stored.daily } };
  const merged = { ...base, ...stored, guide, upgrades: { ...base.upgrades, ...stored.upgrades }, town: { ...base.town, ...stored.town }, event: { ...base.event, ...stored.event }, stats: { ...base.stats, ...stored.stats }, prestige: { ...base.prestige, ...stored.prestige }, trophies: { ...stored.trophies }, recentLines: Array.isArray(stored.recentLines) ? stored.recentLines : [], levels: { ...base.levels, ...stored.levels, stars: { ...(stored.levels && stored.levels.stars) } }, story: { ...base.story, ...stored.story, seen: { ...(stored.story && stored.story.seen) } }, levelRun: null, quests: { ...base.quests, ...stored.quests }, daily: { ...base.daily, ...stored.daily }, settings: { ...base.settings, ...stored.settings } };
  if (typeof stored.muted === "boolean" && !stored.settings) merged.settings.sound = !stored.muted;
  merged.maxTier = Math.max(merged.maxTier || 1, ...merged.board);
  delete merged.muted; delete merged.order;
  if (!Array.isArray(merged.orders)) merged.orders = [];
  return merged;
};
const parse = (raw) => { try { const s = JSON.parse(raw); return s?.board?.length === SIZE ? s : null; } catch { return null; } };

export let state = defaultState();
let loaded = false; // never write the empty default state over a real save while loading
// Reset keeps the guide reward flag, so the one-time welcome gift is never paid twice.
export const resetState = () => { const guideDone = Boolean(state.guide?.done); Object.assign(state, defaultState()); if (guideDone) state.guide.done = true; };

// Picks the newest save between localStorage and the platform data module.
export async function loadState() {
  let local = null;
  try { local = parse(localStorage.getItem(STORAGE_KEY)); } catch { /* storage blocked (sandboxed or third-party iframe): start from the platform data or a fresh save */ }
  const remote = parse(await sdk.getData(STORAGE_KEY));
  const best = [local, remote].filter(Boolean).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0))[0];
  state = best ? migrate(best) : defaultState();
  loaded = true;
  return state;
}
export function persist() {
  if (!loaded) return;
  state.lastSeen = Date.now();
  // A Quest level is a temporary session: save the Factory board, never the level board.
  const snap = state.levelRun ? { ...state, board: state.levelRun.stash, levelRun: null } : state;
  const json = JSON.stringify(snap);
  try { localStorage.setItem(STORAGE_KEY, json); } catch { /* storage may be unavailable in sandboxed iframes */ }
  sdk.setData(STORAGE_KEY, json);
}

// There is no passive income: coins only come from player actions (merging, selling, orders, events, quests).
export const coinMult = () => UPGRADES.income.value(state.upgrades.income) * townIncomeMult() * labMult() * (1 + 0.03 * state.story.pages) * (1 + SPRINKLE_BONUS * state.prestige.sprinkles) * (Date.now() < state.boostUntil ? 2 : 1);
// List price of one spawn; candy values scale with it so the economy keeps pace with the player's level.
export const nominalSpawn = () => 10 + (state.level - 1) * 2 + Math.floor(state.spawns / 30) * 2;
// Low tiers sell for less than they cost to make, high tiers for more, so merging up is where the profit is.
export const listValue = (level) => nominalSpawn() * 2 ** (level - 1) * (0.6 + 0.12 * (level - 1));
export const sellValue = (level) => Math.max(1, Math.round(listValue(level) * coinMult()));
export const mergeBonus = (level) => Math.max(1, Math.round(nominalSpawn() * 2 ** (level - 1) * 0.04 * coinMult()));
// Free for the first 6 spawns, and free again when broke with almost no candy left (no soft-locks without idle income).
export const spawnCost = () => state.spawns < 6 || (state.coins < nominalSpawn() && state.board.filter((l) => l > 0).length < 3) ? 0 : Math.max(1, Math.round(nominalSpawn() * UPGRADES.spawn.value(state.upgrades.spawn) * (1 - Math.min(0.3, 0.01 * state.prestige.sprinkles))));
export const xpNeeded = (level = state.level) => Math.round(80 * 1.25 ** (level - 1));
export const orderXp = (order) => 6 * order.items.reduce((sum, item) => sum + item.level * item.qty, 0);
export const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const yesterdayKey = () => { const d = new Date(Date.now() - 864e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const dailyAvailable = () => state.daily.lastDay !== todayKey();
// Day index (0-6) the player would claim now.
export const dailyNextDay = () => (state.daily.lastDay === yesterdayKey() || state.daily.lastDay === todayKey() ? state.daily.streak : 0) % 7;

export const countOnBoard = (level) => state.board.filter((l) => l === level).length;
export const orderReady = (order) => order.items.every((item) => countOnBoard(item.level) >= item.qty);

// Regulars are equally likely; the two VIPs are rare and only show up once the player reaches level 5.
function pickCustomer() {
  // Never two active orders from the same person (the order being replaced counts too, so the same face does not come straight back).
  const busy = new Set(state.orders.map((o) => o?.who));
  const weights = CUSTOMERS.map((c, i) => (busy.has(i) ? 0 : c.rich ? (state.level >= 5 ? 0.22 : 0) : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return Math.floor(Math.random() * CUSTOMERS.length);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i += 1) { r -= weights[i]; if (r <= 0) return i; }
  return 0;
}
export function makeOrder() {
  const cap = orderTierCap();
  const pick = () => clamp(cap - Math.floor(Math.random() * 2), 2, cap); // orders follow player level, so they push you to merge up
  const kinds = state.level >= 3 && Math.random() < 0.5 ? 2 : 1;
  const first = pick();
  const items = [{ level: first, qty: first <= 3 && Math.random() < 0.5 ? 2 : 1 }];
  const second = first > 2 ? first - 1 : Math.min(first + 1, cap);
  if (kinds === 2 && second !== first) items.push({ level: second, qty: 1 });
  // Orders pay 1.5x the candies' list sell value (plus gems, stars, XP), so delivering beats selling.
  const coins = Math.round(items.reduce((sum, item) => sum + listValue(item.level) * item.qty, 0) * 1.5);
  const top = Math.max(...items.map((item) => item.level));
  const who = pickCustomer();
  return { who, line: pickLine(CUSTOMERS[who].id), items, coins, gems: top >= 4 ? 1 + Math.floor((top - 4) / 2) : 0, stars: top >= 5 ? 2 : 1 };
}
export function ensureOrders() {
  state.orders = state.orders.filter((order) => order?.items && order.who !== undefined);
  const seen = new Set(); state.orders = state.orders.filter((o) => (seen.has(o.who) ? false : (seen.add(o.who), true)));
  while (state.orders.length < 3) state.orders.push(makeOrder());
  state.orderIndex = clamp(state.orderIndex, 0, state.orders.length - 1);
}

/* ---------- daily quests ---------- */
export const QUEST_TYPES = {
  merge: { icon: "candy", target: () => 15 + state.level * 3, reward: { gems: 2 } },
  sell: { icon: "coin", target: () => 6 + Math.floor(state.level / 2), reward: { coins: 150 } },
  spawn: { icon: "stack", target: () => 12 + state.level * 2, reward: { coins: 120 } },
  deliver: { icon: "gift", target: () => 3 + Math.floor(state.level / 4), reward: { gems: 3 } },
  balloon: { icon: "star", target: () => 2, reward: { gems: 2 }, minLevel: 2 },
  event: { icon: "heart", target: () => 1, reward: { gems: 3 }, minLevel: 3 },
};
export const BONUS_CHEST = { coins: 300, gems: 5 };
export function ensureQuests() {
  const q = state.quests;
  if (q.day === todayKey() && q.list.length === 3 && q.list.every((x) => QUEST_TYPES[x.id])) return false;
  const pool = Object.entries(QUEST_TYPES).filter(([, def]) => (def.minLevel || 1) <= state.level).map(([id]) => id).sort(() => Math.random() - 0.5);
  q.day = todayKey(); q.bonusClaimed = false;
  q.list = pool.slice(0, 3).map((id) => ({ id, target: QUEST_TYPES[id].target(), progress: 0, claimed: false }));
  return true;
}
export function trackQuest(id, n = 1) {
  ensureQuests();
  const quest = state.quests.list.find((x) => x.id === id);
  if (quest && quest.progress < quest.target) quest.progress = Math.min(quest.target, quest.progress + n);
}
export const questsClaimable = () => state.quests.list.filter((x) => x.progress >= x.target && !x.claimed).length + (state.quests.list.length === 3 && state.quests.list.every((x) => x.claimed) && !state.quests.bonusClaimed ? 1 : 0);
export const msToTomorrow = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d - Date.now(); };

export const restoredPercent = () => { const keys = Object.keys(BUILDINGS); const total = keys.reduce((n, k) => n + BUILDINGS[k].max, 0); return Math.round((keys.reduce((n, k) => n + buildingLevel(k), 0) / total) * 100); };

/* ---------- late-game: Grand Reopening (prestige) and trophies ---------- */
export const REBIRTH_LEVEL = 12;
export const SPRINKLE_BONUS = 0.08;
export const canRebirth = () => state.level >= REBIRTH_LEVEL;
export const rebirthGain = () => Math.max(1, Math.floor((state.level - 6) / 3)) + Math.floor(Math.max(0, state.event.wins - state.prestige.winsClaimed) / 5);

export const TROPHY_FAMILIES = [
  { id: "merges", targets: [100, 500, 2500], value: () => state.stats.merges },
  { id: "delivered", targets: [10, 50, 250], value: () => state.stats.delivered },
  { id: "sold", targets: [25, 150, 800], value: () => state.stats.sold },
  { id: "balloons", targets: [5, 25, 100], value: () => state.stats.balloons },
  { id: "monsters", targets: [3, 15, 50], value: () => state.event.wins },
  { id: "candy", targets: [5, 7, 8], value: () => state.maxTier },
  { id: "restored", targets: [25, 60, 100], value: () => restoredPercent() },
  { id: "questStars", targets: [15, 45, 90], value: () => Object.values(state.levels.stars).reduce((a, b) => a + b, 0) },
  { id: "rebirths", targets: [1, 3, 10], value: () => state.prestige.rebirths },
  { id: "robbers", targets: [1, 5, 20], value: () => state.stats.robbers },
];
export const TROPHY_GEMS = [3, 6, 12];
// The next unclaimed tier of each family (null when all three are claimed).
export const trophyTier = (fam) => { for (let i = 0; i < 3; i += 1) if (!state.trophies[`${fam.id}:${i}`]) return i; return null; };
export const trophiesClaimable = () => TROPHY_FAMILIES.filter((f) => { const i = trophyTier(f); return i !== null && f.value() >= f.targets[i]; }).length;

