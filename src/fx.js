// Lightweight DOM effects (Web Animations API): floating text, particle bursts, shakes, haptics.
const layer = () => document.querySelector("#fx");
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const BASE = import.meta.env.BASE_URL;

export const cellCenter = (index) => {
  const el = document.querySelector(`.ui-cell[data-index="${index}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};

export function floatText(x, y, text, cls = "", iconName = "") {
  const host = layer(); if (!host) return;
  const el = document.createElement("div");
  el.className = `float-text ${cls}`;
  if (iconName) { const img = document.createElement("img"); img.src = `${BASE}assets/ui/${iconName}.png`; img.alt = ""; el.appendChild(img); }
  el.appendChild(document.createTextNode(text)); el.style.left = `${x}px`; el.style.top = `${y}px`;
  host.appendChild(el);
  const anim = el.animate([{ transform: "translate(-50%, 0) scale(.6)", opacity: 0 }, { transform: "translate(-50%, -18px) scale(1.15)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, -64px) scale(1)", opacity: 0 }], { duration: 900, easing: "ease-out" });
  anim.onfinish = () => el.remove();
}

export function burst(x, y, { count = 10, spread = 70, kind = "star_04", hue = 0 } = {}) {
  const host = layer(); if (!host || reduced()) return;
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement("img");
    el.src = `${BASE}assets/fx/${kind}.png`; el.className = "particle"; el.alt = "";
    const size = 14 + Math.random() * 16; el.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;filter:sepia(1) saturate(6) hue-rotate(${hue + Math.random() * 50 - 20}deg) drop-shadow(0 0 4px #fff8)`;
    host.appendChild(el);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6; const dist = spread * (0.5 + Math.random() * 0.8);
    const anim = el.animate([{ transform: "translate(-50%,-50%) scale(.3) rotate(0)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(1) rotate(${Math.random() * 240 - 120}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(calc(-50% + ${Math.cos(angle) * dist * 1.2}px), calc(-50% + ${Math.sin(angle) * dist * 1.2 + 14}px)) scale(.2)`, opacity: 0 }], { duration: 520 + Math.random() * 260, easing: "cubic-bezier(.2,.8,.3,1)" });
    anim.onfinish = () => el.remove();
  }
}

export function ring(x, y, color = "#ffd54a") {
  const host = layer(); if (!host || reduced()) return;
  const el = document.createElement("div"); el.className = "ring"; el.style.cssText = `left:${x}px;top:${y}px;border-color:${color}`;
  host.appendChild(el);
  const anim = el.animate([{ transform: "translate(-50%,-50%) scale(.3)", opacity: 0.9 }, { transform: "translate(-50%,-50%) scale(1.6)", opacity: 0 }], { duration: 420, easing: "ease-out" });
  anim.onfinish = () => el.remove();
}

export function shake(strength = 6) {
  if (reduced()) return;
  document.querySelector("#ui")?.animate([{ transform: "translate(0,0)" }, { transform: `translate(${-strength}px, ${strength / 2}px)` }, { transform: `translate(${strength}px, ${-strength / 2}px)` }, { transform: "translate(0,0)" }], { duration: 220 });
}

let haptics = true;
export const setHaptics = (on) => { haptics = on; };
export const vibrate = (ms = 12) => { if (haptics) try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };
