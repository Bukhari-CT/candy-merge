// Static checks for the CrazyGames checklist: English completeness, external links, fullscreen, ad entry points.
import fs from "node:fs";
import path from "node:path";
globalThis.__PLATFORM__ = "crazygames";
const src = (f) => fs.readFileSync(path.join("src", f), "utf8");
const files = fs.readdirSync("src").filter((f) => f.endsWith(".js"));
const all = files.map((f) => [f, src(f)]);
const { default: _x } = { default: null };
const i18n = await import("../../src/i18n.js");
const { t, setLang } = i18n;
const out = {};
// 1. every t("literal") key exists in English; also literal keys passed to itemName-like helpers are skipped
setLang("en");
const used = new Set(); for (const [, text] of all) for (const m of text.matchAll(/\bt\(\s*["']([A-Za-z0-9_]+)["']\s*\)/g)) used.add(m[1]);
out.missingEnglishKeys = [...used].filter((k) => { try { return t(k) === k || t(k) === undefined || t(k) === ""; } catch { return true; } });
// 2. other languages: keys present in en but missing in es/fr (they fall back to English)
const raw = src("i18n.js"); const langs = {};
for (const lang of ["en", "es", "fr"]) { setLang(lang); langs[lang] = lang; }
out.usedKeys = used.size;
// 3. external links, fullscreen, window.open, hrefs
const html = fs.readFileSync("index.html", "utf8");
const urlRe = /https?:\/\/[^\s"'`)<>]+/g;
out.externalUrls = [...new Set([...all.flatMap(([f, text]) => (text.match(urlRe) || []).map((u) => `${f}: ${u}`)), ...(html.match(urlRe) || []).map((u) => `index.html: ${u}`)])];
out.hrefOrWindowOpen = all.flatMap(([f, text]) => [...text.matchAll(/window\.open|location\.href\s*=|<a\s[^>]*href|target="_blank"/g)].map((m) => `${f}: ${m[0]}`));
out.fullscreen = all.flatMap(([f, text]) => [...text.matchAll(/requestFullscreen|webkitRequestFullscreen|fullscreen/gi)].map((m) => `${f}: ${m[0]}`));
// 4. every rewarded ad call site
out.rewardedCallSites = all.flatMap(([f, text]) => text.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /rewardedAd\(\)/.test(l) && !/rewardedAd\(\) \{|rewardedAd: |async rewardedAd/.test(l)).map(([n, l]) => `${f}:${n}  ${l.trim().slice(0, 150)}`));
out.interstitialCallSites = all.flatMap(([f, text]) => text.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /midgameAd\(\)|requestAd\(/.test(l) && f !== "sdk.js" && f !== "sdk-playgama.js").map(([n, l]) => `${f}:${n}  ${l.trim().slice(0, 130)}`));
console.log(JSON.stringify(out, null, 1));
