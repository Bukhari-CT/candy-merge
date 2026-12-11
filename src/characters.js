// Hand-built SVG portraits in one outlined candy style, so characters match the icon pack.
const O = "#4a1d5c";
const stroke = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 6.5) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r + 1}" fill="#fff" ${stroke} stroke-width="2"/><circle cx="${x}" cy="${y + 1}" r="${r / 2 + 0.5}" fill="${O}" class="pupil"/><circle cx="${x + 1.8}" cy="${y - 1.2}" r="1.7" fill="#fff"/>`;
const eyes = (y = 52, gap = 17, r) => eye(50 - gap, y, r) + eye(50 + gap, y, r);
const cheeks = (y = 62, gap = 24) => `<ellipse cx="${50 - gap}" cy="${y}" rx="6" ry="4" fill="#ff8fb3" opacity=".6"/><ellipse cx="${50 + gap}" cy="${y}" rx="6" ry="4" fill="#ff8fb3" opacity=".6"/>`;
const mouth = (mood, y = 68) => mood === "sad" ? `<path d="M41 ${y + 5} Q50 ${y - 4} 59 ${y + 5}" fill="none" ${stroke}/>` : mood === "wow" ? `<ellipse cx="50" cy="${y + 2}" rx="5" ry="6" fill="#8a2b4a" ${stroke} stroke-width="2"/>` : `<path d="M40 ${y} Q50 ${y + 12} 60 ${y}" fill="#fff" ${stroke} stroke-width="2.5"/>`;
const nose = (y = 60, c = O) => `<ellipse cx="50" cy="${y}" rx="5" ry="3.5" fill="${c}"/>`;
const brows = (tilt = 6) => `<path d="M26 ${40 - tilt / 2} L42 ${40 + tilt}" ${stroke}/><path d="M74 ${40 - tilt / 2} L58 ${40 + tilt}" ${stroke}/>`;

const ART = {
  barry: (m) => `<circle cx="22" cy="26" r="13" fill="#b9733f" ${stroke}/><circle cx="22" cy="26" r="6" fill="#f2b98d"/><circle cx="78" cy="26" r="13" fill="#b9733f" ${stroke}/><circle cx="78" cy="26" r="6" fill="#f2b98d"/>
    <circle cx="50" cy="56" r="36" fill="#c98349" ${stroke}/><ellipse cx="50" cy="68" rx="17" ry="13" fill="#f6d2a8" ${stroke} stroke-width="2"/>${eyes(50)}${cheeks(60, 28)}${nose(62)}${mouth(m, 70).replace("fill=\"#fff\"", "fill=\"#fff\"")}`,
  mia: (m) => `<ellipse cx="36" cy="24" rx="10" ry="26" fill="#fff" ${stroke}/><ellipse cx="36" cy="26" rx="5" ry="18" fill="#ffb3d0"/><ellipse cx="64" cy="24" rx="10" ry="26" fill="#fff" ${stroke}/><ellipse cx="64" cy="26" rx="5" ry="18" fill="#ffb3d0"/>
    <ellipse cx="50" cy="62" rx="33" ry="31" fill="#fff6fa" ${stroke}/>${eyes(58, 16)}${cheeks(68, 24)}${nose(66, "#ff7aa8")}${mouth(m, 73)}<path d="M40 38 L50 32 L60 38 L50 44Z" fill="#ff5fa2" ${stroke} stroke-width="2"/>`,
  finn: (m) => `<path d="M16 46 L22 8 L44 28Z" fill="#f08a2c" ${stroke}/><path d="M24 36 L26 18 L36 28Z" fill="#3b1d3a"/><path d="M84 46 L78 8 L56 28Z" fill="#f08a2c" ${stroke}/><path d="M76 36 L74 18 L64 28Z" fill="#3b1d3a"/>
    <path d="M50 22 C80 22 90 46 86 62 C82 82 66 90 50 90 C34 90 18 82 14 62 C10 46 20 22 50 22Z" fill="#f59a3d" ${stroke}/><path d="M14 62 C22 70 36 66 50 78 C64 66 78 70 86 62 C82 82 66 90 50 90 C34 90 18 82 14 62Z" fill="#fff3df"/>${eyes(52, 17, 6)}${nose(68, O)}${mouth(m, 74)}`,
  pip: (m) => `<circle cx="20" cy="24" r="13" fill="#3a2a46" ${stroke}/><circle cx="80" cy="24" r="13" fill="#3a2a46" ${stroke}/><circle cx="50" cy="56" r="36" fill="#fff" ${stroke}/>
    <ellipse cx="33" cy="52" rx="11" ry="13" fill="#3a2a46" transform="rotate(20 33 52)"/><ellipse cx="67" cy="52" rx="11" ry="13" fill="#3a2a46" transform="rotate(-20 67 52)"/>${eyes(52, 17, 5)}${cheeks(66, 28)}${nose(64)}${mouth(m, 71)}
    <path d="M36 24 L50 -2 L64 24Z" fill="#ff5fa2" ${stroke} stroke-width="2.5"/><circle cx="50" cy="-2" r="4" fill="#ffd54a" ${stroke} stroke-width="2"/>`,
  fred: (m) => `<ellipse cx="50" cy="62" rx="40" ry="30" fill="#6fd16b" ${stroke}/><circle cx="29" cy="32" r="15" fill="#6fd16b" ${stroke}/><circle cx="71" cy="32" r="15" fill="#6fd16b" ${stroke}/>${eye(29, 32, 8)}${eye(71, 32, 8)}
    <ellipse cx="50" cy="70" rx="24" ry="14" fill="#c9f2b8"/>${cheeks(64, 30)}<circle cx="45" cy="56" r="1.8" fill="${O}"/><circle cx="55" cy="56" r="1.8" fill="${O}"/>${mouth(m, 69)}`,
  cathy: (m) => `<circle cx="50" cy="60" r="30" fill="#ffe0c2" ${stroke}/>${eyes(60, 15, 6)}${cheeks(71, 22)}${mouth(m, 74)}
    <path d="M18 46 C14 22 34 12 50 20 C66 12 86 22 82 46 C70 38 62 34 50 36 C38 34 30 38 18 46Z" fill="#ff8fc0" ${stroke}/><path d="M34 22 C40 8 60 8 66 22" fill="#ffb3d6" ${stroke} stroke-width="2.5"/><circle cx="50" cy="8" r="7" fill="#e83a52" ${stroke} stroke-width="2.5"/><path d="M50 2 Q54 -6 60 -4" fill="none" ${stroke} stroke-width="2.5"/>`,
  granny: (m) => `<circle cx="30" cy="22" r="14" fill="#f4eef8" ${stroke}/><circle cx="70" cy="22" r="14" fill="#f4eef8" ${stroke}/><circle cx="50" cy="12" r="14" fill="#f4eef8" ${stroke}/>
    <ellipse cx="50" cy="58" rx="32" ry="33" fill="#ffe0c2" ${stroke}/><path d="M20 44 C24 24 76 24 80 44 C70 34 30 34 20 44Z" fill="#f4eef8" ${stroke} stroke-width="2.5"/>
    <circle cx="35" cy="54" r="11" fill="#d8f2ff" fill-opacity=".6" ${stroke} stroke-width="2.5"/><circle cx="65" cy="54" r="11" fill="#d8f2ff" fill-opacity=".6" ${stroke} stroke-width="2.5"/><path d="M46 54 L54 54" ${stroke} stroke-width="2.5"/>
    <circle cx="35" cy="55" r="3.5" fill="${O}"/><circle cx="65" cy="55" r="3.5" fill="${O}"/>${cheeks(68, 24)}${mouth(m, 71)}${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${22 + i * 9.3}" cy="${90 - Math.abs(i - 3) * -2.2 - 8}" r="3.6" fill="#fff" ${stroke} stroke-width="1.5"/>`).join("")}`,
  sourking: (m) => `<path d="M14 62 C10 30 30 18 50 18 C70 18 90 30 86 62 C84 84 66 92 50 92 C34 92 16 84 14 62Z" fill="#8a3fd1" ${stroke}/><path d="M26 22 L30 2 L40 14 L50 -2 L60 14 L70 2 L74 22Z" fill="#ffd54a" ${stroke}/><circle cx="50" cy="12" r="3.5" fill="#e83a52"/>
    ${brows(10)}${eye(34, 50, 7)}${eye(66, 50, 7)}<path d="M30 70 L36 80 L42 70 L50 82 L58 70 L64 80 L70 70 Q50 62 30 70Z" fill="#fff" ${stroke} stroke-width="2.5"/>`,
};
const monster = (color, extra = "") => (m) => `<path d="M14 66 C8 36 28 16 50 16 C72 16 92 36 86 66 C84 86 68 92 50 92 C32 92 16 86 14 66Z" fill="${color}" ${stroke}/>${extra}
  ${brows(9)}${eye(34, 48, 7)}${eye(66, 48, 7)}<path d="M30 68 L35 76 L40 68 L45 77 L50 68 L55 77 L60 68 L65 76 L70 68 Q50 60 30 68Z" fill="#fff" ${stroke} stroke-width="2.5"/><path d="M80 74 Q84 82 80 88 Q76 82 80 74Z" fill="#b8f0ff" ${stroke} stroke-width="2"/>`;
ART.monsterLemon = monster("#ffe34d", `<path d="M44 16 Q50 4 62 10" fill="#6fd16b" ${stroke}/>`);
ART.monsterPickle = monster("#8bd44c", `<circle cx="30" cy="30" r="3" fill="#5ea02a"/><circle cx="66" cy="26" r="3" fill="#5ea02a"/><circle cx="72" cy="40" r="2.5" fill="#5ea02a"/>`);
ART.monsterGrape = monster("#a04cd6", `<circle cx="34" cy="28" r="4" fill="#c58af0"/><circle cx="70" cy="30" r="4" fill="#c58af0"/>`);
ART.monsterBerry = monster("#5b78e0", `<path d="M40 16 L44 6 L50 14 L56 6 L60 16Z" fill="#6fd16b" ${stroke} stroke-width="2.5"/>`);


// ---- second cast: more regulars, two rare VIP customers, the robber and the police ----
ART.lola = (m) => `<circle cx="50" cy="56" r="44" fill="#e08a2b" ${stroke}/><circle cx="22" cy="26" r="10" fill="#ffd27a" ${stroke}/><circle cx="78" cy="26" r="10" fill="#ffd27a" ${stroke}/>
  <circle cx="50" cy="58" r="31" fill="#ffd27a" ${stroke}/>${eyes(52, 15, 6)}<ellipse cx="50" cy="66" rx="13" ry="9" fill="#fff1c9"/><path d="M44 61 L56 61 L50 68Z" fill="#ff7aa8" ${stroke} stroke-width="2"/>${cheeks(66, 25)}${mouth(m, 71)}`;
ART.otto = (m) => `<path d="M16 38 L20 6 L42 24Z" fill="#8b6b4a" ${stroke}/><path d="M84 38 L80 6 L58 24Z" fill="#8b6b4a" ${stroke}/><circle cx="50" cy="58" r="37" fill="#8b6b4a" ${stroke}/>
  <ellipse cx="50" cy="82" rx="20" ry="11" fill="#e8cfa3" ${stroke} stroke-width="2"/><circle cx="33" cy="50" r="17" fill="#fff3d9" ${stroke}/><circle cx="67" cy="50" r="17" fill="#fff3d9" ${stroke}/>
  <circle cx="33" cy="52" r="8" fill="${O}"/><circle cx="67" cy="52" r="8" fill="${O}"/><circle cx="36" cy="49" r="2.6" fill="#fff"/><circle cx="70" cy="49" r="2.6" fill="#fff"/><path d="M42 64 L58 64 L50 76Z" fill="#ffa931" ${stroke} stroke-width="2.5"/>${cheeks(66, 32)}`;
ART.ruby = (m) => `<path d="M18 44 L22 8 L46 26Z" fill="#b9b3cc" ${stroke}/><path d="M26 34 L27 18 L38 27Z" fill="#ffb3c9"/><path d="M82 44 L78 8 L54 26Z" fill="#b9b3cc" ${stroke}/><path d="M74 34 L73 18 L62 27Z" fill="#ffb3c9"/>
  <ellipse cx="50" cy="60" rx="35" ry="31" fill="#c9c4d6" ${stroke}/>${eyes(54, 17, 6)}${nose(64, "#ff7aa8")}${mouth(m, 68)}<path d="M8 60 L26 62 M8 70 L26 68 M92 60 L74 62 M92 70 L74 68" fill="none" ${stroke} stroke-width="2"/>${cheeks(66, 26)}
  <path d="M70 14 L82 8 L82 24 L70 18Z M70 14 L58 8 L58 24 L70 18Z" fill="#ff4d6d" ${stroke} stroke-width="2.5"/><circle cx="70" cy="16" r="4" fill="#ff4d6d" ${stroke} stroke-width="2"/>`;
ART.max = (m) => `<circle cx="22" cy="28" r="19" fill="#c7b9d9" ${stroke}/><circle cx="22" cy="28" r="10" fill="#ffb3c9"/><circle cx="78" cy="28" r="19" fill="#c7b9d9" ${stroke}/><circle cx="78" cy="28" r="10" fill="#ffb3c9"/>
  <ellipse cx="50" cy="62" rx="31" ry="29" fill="#ddd2ea" ${stroke}/>${eyes(56, 15, 6)}${cheeks(67, 24)}${nose(66, "#ff7aa8")}${mouth("happy", 71)}<rect x="45" y="76" width="4.5" height="7" rx="1.5" fill="#fff" ${stroke} stroke-width="1.5"/><rect x="50.5" y="76" width="4.5" height="7" rx="1.5" fill="#fff" ${stroke} stroke-width="1.5"/>
  <path d="M10 64 L28 66 M10 74 L28 71 M90 64 L72 66 M90 74 L72 71" fill="none" ${stroke} stroke-width="2"/>`;
ART.baron = (m) => `<path d="M16 40 Q4 52 14 66 Q24 56 26 42Z" fill="#ff9fb4" ${stroke}/><path d="M84 40 Q96 52 86 66 Q76 56 74 42Z" fill="#ff9fb4" ${stroke}/>
  <circle cx="50" cy="60" r="34" fill="#ffb3c1" ${stroke}/><ellipse cx="50" cy="68" rx="16" ry="11" fill="#ff8fa5" ${stroke} stroke-width="2.5"/><ellipse cx="44" cy="68" rx="2.6" ry="4" fill="#8a2b4a"/><ellipse cx="56" cy="68" rx="2.6" ry="4" fill="#8a2b4a"/>
  ${eye(34, 52, 6)}${eye(66, 52, 6)}<circle cx="66" cy="52" r="12" fill="none" stroke="#ffc42e" stroke-width="3"/><path d="M72 62 Q80 74 78 86" fill="none" stroke="#ffc42e" stroke-width="2"/>
  <path d="M30 78 Q40 70 50 78 Q60 70 70 78 Q60 90 50 82 Q40 90 30 78Z" fill="#3a2a46" ${stroke} stroke-width="2"/><path d="M20 30 L80 30" stroke="${O}" stroke-width="3"/>
  <path d="M22 30 Q22 28 28 28 L72 28 Q78 28 78 30 L82 34 Q50 40 18 34Z" fill="#2b2338" ${stroke}/><rect x="31" y="2" width="38" height="28" rx="3" fill="#2b2338" ${stroke}/><rect x="31" y="20" width="38" height="6" fill="#ffc42e"/>`;
ART.truffle = (m) => `<circle cx="18" cy="52" r="15" fill="#fff0f6" ${stroke}/><circle cx="82" cy="52" r="15" fill="#fff0f6" ${stroke}/><circle cx="26" cy="72" r="13" fill="#fff0f6" ${stroke}/><circle cx="74" cy="72" r="13" fill="#fff0f6" ${stroke}/>
  <circle cx="50" cy="20" r="16" fill="#fff0f6" ${stroke}/><circle cx="50" cy="60" r="31" fill="#fffafc" ${stroke}/>
  <path d="M30 24 L36 8 L42 20 L50 4 L58 20 L64 8 L70 24Z" fill="#ffd54a" ${stroke} stroke-width="2.5"/><circle cx="50" cy="12" r="3" fill="#ff4d6d"/><circle cx="38" cy="18" r="2.3" fill="#5bd1ff"/><circle cx="62" cy="18" r="2.3" fill="#5bd1ff"/>
  ${eyes(56, 15, 6)}<path d="M33 49 L28 45 M36 47 L33 42 M67 49 L72 45 M64 47 L67 42" ${stroke} stroke-width="2"/>${nose(64, O)}<path d="M42 70 Q50 80 58 70 Q50 74 42 70Z" fill="#ff3b7a" ${stroke} stroke-width="2"/>${cheeks(66, 24)}
  ${[0,1,2,3,4,5].map((i) => `<circle cx="${29 + i * 8.4}" cy="${90 - Math.abs(i - 2.5) * -1.2 - 6}" r="3.4" fill="#fff" ${stroke} stroke-width="1.5"/>`).join("")}`;
ART.sam = (m) => `<circle cx="20" cy="34" r="12" fill="#8d939c" ${stroke}/><circle cx="80" cy="34" r="12" fill="#8d939c" ${stroke}/><circle cx="50" cy="60" r="34" fill="#9aa0a8" ${stroke}/>
  <path d="M18 52 Q50 36 82 52 L80 66 Q50 54 20 66Z" fill="#2b2b36" ${stroke} stroke-width="2.5"/><ellipse cx="35" cy="56" rx="9" ry="8" fill="#fff"/><ellipse cx="65" cy="56" rx="9" ry="8" fill="#fff"/><circle cx="37" cy="57" r="4.2" fill="${O}"/><circle cx="67" cy="57" r="4.2" fill="${O}"/>
  <ellipse cx="50" cy="74" rx="15" ry="11" fill="#e7e9ee" ${stroke} stroke-width="2"/><ellipse cx="50" cy="69" rx="5.5" ry="3.6" fill="${O}"/><path d="M38 78 Q52 86 64 76" fill="none" ${stroke} stroke-width="2.5"/><path d="M60 77 L64 74" ${stroke} stroke-width="2.5"/>
  <path d="M20 40 Q20 8 50 8 Q80 8 80 40Z" fill="#2b2b36" ${stroke}/><rect x="17" y="34" width="66" height="9" rx="4" fill="#4a4a5c" ${stroke} stroke-width="2.5"/><circle cx="50" cy="4" r="5" fill="#4a4a5c" ${stroke} stroke-width="2.5"/>`;
ART.bo = (m) => `<ellipse cx="14" cy="56" rx="12" ry="26" fill="#7a5130" ${stroke} transform="rotate(14 14 56)"/><ellipse cx="86" cy="56" rx="12" ry="26" fill="#7a5130" ${stroke} transform="rotate(-14 86 56)"/>
  <circle cx="50" cy="60" r="33" fill="#f3e2c4" ${stroke}/><ellipse cx="50" cy="70" rx="17" ry="13" fill="#fff6e2" ${stroke} stroke-width="2"/>${eyes(56, 15, 6)}${nose(66, O)}${mouth(m, 72)}${cheeks(68, 27)}
  <path d="M22 38 Q22 8 50 8 Q78 8 78 38Z" fill="#2d5fd1" ${stroke}/><rect x="14" y="34" width="72" height="10" rx="5" fill="#1d3f94" ${stroke} stroke-width="2.5"/><path d="M50 14 L53 22 L61 22 L55 27 L57 35 L50 30 L43 35 L45 27 L39 22 L47 22Z" fill="#ffd54a" ${stroke} stroke-width="2" transform="translate(0 -2) scale(1 .9) translate(0 4)"/>`;

// Drop AI/hand-drawn art into src/art/characters/<id>.png|webp (optional <id>_sad / <id>_wow). It replaces the built-in SVG automatically.
// import.meta.glob only exists under Vite; the try/catch keeps this file importable from Node scripts.
let FILES = {};
try { FILES = import.meta.glob("./art/characters/*.{png,webp}", { eager: true, query: "?url", import: "default" }); } catch { /* not running under Vite */ }
const ART_URLS = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split("/").pop().replace(/\.(png|webp)$/, "").toLowerCase(), url]));
export const hasPortrait = (id) => Boolean(ART[id] || ART_URLS[id.toLowerCase()]);
export function portrait(id, { mood = "happy", size = 80, className = "" } = {}) {
  const lid = id.toLowerCase(); const key = mood !== "happy" && ART_URLS[`${lid}_${mood}`] ? `${lid}_${mood}` : lid;
  if (ART_URLS[key]) return `<img class="portrait art ${className}" src="${ART_URLS[key]}" width="${size}" height="${size}" alt="${id}" draggable="false">`;
  const art = ART[id]; if (!art) return "";
  return `<svg class="portrait ${className}" width="${size}" height="${size}" viewBox="-4 -8 108 108" role="img" aria-label="${id}" xmlns="http://www.w3.org/2000/svg">${art(mood)}</svg>`;
}
