// English completeness for dynamic keys, and es/fr gaps (they fall back to English).
globalThis.__PLATFORM__ = "crazygames"; globalThis.localStorage = { getItem: () => null, setItem() {} };
const { t, setLang } = await import("../../src/i18n.js");
const S = await import("../../src/state.js"); const L = await import("../../src/levels.js"); const Q = await import("../../src/state.js");
const keys = new Set(["questSweeten", "bossFight", "faceBoss", "bossRule", "bossTapHint", "bossTapNow", "guideStep4", "guideStep4Clear", "doubleCoins", "tapHint"]);
for (const b of Object.values(S.BUILDINGS)) { keys.add(b.name); keys.add(b.desc); }
for (const u of Object.values(S.UPGRADES)) { keys.add(u.name); keys.add(u.desc); }
for (let i = 0; i < 4; i += 1) keys.add(`stage${i}`);
for (const d of Object.keys(L.DIFFS)) keys.add(`diff_${d}`);
for (const c of L.CHAPTERS) keys.add(c.name);
for (const m of ["monsterLemon", "monsterPickle", "monsterGrape", "monsterBerry"]) keys.add(m);
for (const k of Object.keys(Q.QUEST_TYPES)) keys.add(`quest_${k}`), keys.add(k);
const gap = {};
for (const lang of ["en", "es", "fr"]) { setLang(lang); gap[lang] = [...keys].filter((k) => t(k) === k && !["gems"].includes(k)); }
// full key diff between tables, by parsing the source
import fs from "node:fs";
const raw = fs.readFileSync("src/i18n.js", "utf8");
const tableKeys = (name) => { const start = raw.indexOf(`const ${name} = {`); const end = raw.indexOf("\n};", start); const block = raw.slice(start, end); return new Set([...block.matchAll(/(?:^|[\s,{])([A-Za-z_][A-Za-z0-9_]*):/g)].map((m) => m[1])); };
const en = tableKeys("en"), es = tableKeys("es"), fr = tableKeys("fr");
console.log(JSON.stringify({ dynamicKeysChecked: keys.size, missingInEnglishDynamic: gap.en, missingInEs: [...en].filter((k) => !es.has(k)), missingInFr: [...en].filter((k) => !fr.has(k)), extraInEsNotEn: [...es].filter((k) => !en.has(k)) }, null, 1));
