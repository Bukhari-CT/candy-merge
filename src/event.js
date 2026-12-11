// Sour-monster event rules: no DOM, so the balance can be simulated in Node.
import { UPGRADES, clamp, coinMult, nominalSpawn, spawnCost, state } from "./state.js";

export const MONSTERS = [
  { emoji: "🍋", name: "monsterLemon" }, { emoji: "🥒", name: "monsterPickle" }, { emoji: "🍇", name: "monsterGrape" }, { emoji: "🫐", name: "monsterBerry" },
];
export const EVENT = { firstDelay: 3 * 60e3, interval: 6 * 60e3, warn: 60e3, duration: 20, minLevel: 3, maxDefenders: 3, rushCost: 3, rushMult: 1.5 };

// Strongest candies on the board, one entry per occupied cell.
export const topCandies = (n = 12) => state.board.map((level, index) => ({ index, level })).filter((c) => c.level).sort((a, b) => b.level - a.level).slice(0, n);
const rawPower = (level) => 2 ** (level - 1);

export function makeMonster() {
  const top = topCandies(3);
  const levels = [...new Set(state.board.filter((l) => l >= 2))];
  const weak = levels.length ? levels[Math.floor(Math.random() * levels.length)] : 0;
  const wins = state.event.wins;
  const hp = Math.max(8, Math.round(top.reduce((sum, c) => sum + rawPower(c.level), 0) * 10 * Math.min(4, 1 + 0.15 * wins)));
  const kind = MONSTERS[wins % MONSTERS.length];
  return { emoji: kind.emoji, name: kind.name, weak, hp };
}

export const powerOf = (level, monster, rush) => rawPower(level) * UPGRADES.shield.value(state.upgrades.shield) * (monster.weak === level ? 2 : 1) * (rush ? EVENT.rushMult : 1);
// Default squad: the three strongest candies once weakness is counted.
export const bestSquad = (monster) => topCandies(40).sort((a, b) => powerOf(b.level, monster) - powerOf(a.level, monster)).slice(0, EVENT.maxDefenders).map((c) => c.index);

export function startBattle(monster, squad, rush) {
  return { monster, rush, hp: monster.hp, maxHp: monster.hp, time: EVENT.duration, defenders: squad.map((index) => ({ index, level: state.board[index], dmg: 0 })), tapDmg: 0, taps: 0, done: false, won: false };
}
function hit(b, amount) { b.hp = Math.max(0, b.hp - amount); }
export function stepBattle(b, dt) {
  if (b.done) return;
  for (const d of b.defenders) { const dmg = 0.5 * powerOf(d.level, b.monster, b.rush) * dt; d.dmg += dmg; hit(b, dmg); }
  b.time = Math.max(0, b.time - dt);
  finish(b);
}
export function tapBattle(b) {
  if (b.done || !b.defenders.length) return;
  const best = Math.max(...b.defenders.map((d) => powerOf(d.level, b.monster, b.rush)));
  const dmg = 0.15 * best; b.tapDmg += dmg; b.taps += 1; hit(b, dmg); finish(b);
}
function finish(b) { if (b.hp <= 0) { b.done = true; b.won = true; } else if (b.time <= 0) { b.done = true; b.won = false; } }

export const starsFor = (b) => (!b.won ? 0 : b.time / EVENT.duration >= 0.5 ? 3 : b.time / EVENT.duration >= 0.2 ? 2 : 1);
export function rewardsFor(stars) {
  if (!stars) return { coins: Math.round(spawnCost() * 2), gems: 0, stars: 0, xp: 5 };
  const coins = Math.round(nominalSpawn() * 12 * coinMult() * (0.6 + 0.4 * stars));
  return { coins, gems: stars + ((state.event.wins + 1) % 5 === 0 ? 5 : 0), stars, xp: 20 + 10 * stars };
}

/* ---------- scheduling ---------- */
export const warnLeft = () => Math.max(0, state.event.warnUntil - Date.now());
// Returns "warn" when a warning just started, "left" when the monster wandered off, else null.
export function eventTick() {
  const ev = state.event; const now = Date.now();
  if (state.level < EVENT.minLevel) return null;
  if (!ev.nextAt) ev.nextAt = now + EVENT.firstDelay;
  if (ev.warnUntil && now >= ev.warnUntil) { ev.warnUntil = 0; ev.nextAt = now + EVENT.interval; return "left"; }
  if (!ev.warnUntil && now >= ev.nextAt) { ev.warnUntil = now + EVENT.warn; ev.monster = makeMonster(); return "warn"; }
  return null;
}
export function endEvent() { state.event.warnUntil = 0; state.event.nextAt = Date.now() + EVENT.interval; }
export { clamp };
