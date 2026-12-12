import "./style.css";
import { sdk } from "./sdk.js";
import { startLoading, setProgress, showMenu, initUi, refreshHUD } from "./ui.js";
import { SIZE, START_BOARD, ensureOrders, loadState, persist, state } from "./state.js";

// The painted DOM board is the visible and interactive layer. Set SHOW_3D to true to bring back the Babylon scene (needs WebGL).
const SHOW_3D = false;
let board = { renderItem() {}, renderBoard() {} };
if (SHOW_3D) { try { board = (await import("./board3d.js")).createBoard3D(); } catch { /* no WebGL: the DOM board still works */ } }

initUi({ renderItem: (...args) => board.renderItem(...args) });
function startTimers() {
  setInterval(() => refreshHUD(), 500);
  setInterval(persist, 5000);
  window.addEventListener("pagehide", persist);
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(); });
}
async function boot() {
  startLoading();
  setProgress(0.05);
  await sdk.init();
  sdk.loadingStart();
  setProgress(0.25);
  await loadState();
  ensureOrders();
  if (!state.board.some(Boolean)) state.board = [...START_BOARD];
  setProgress(0.5);
  // Preload the sprite sheets so the first board paint is instant.
  const base = import.meta.env.BASE_URL;
  const sheets = ["assets/factory-backdrop.webp", ...Array.from({ length: 8 }, (_, i) => `assets/items/${i + 1}.png`), ...["coin", "gem", "star", "empty-star", "lock", "gift"].map((n) => `assets/ui/${n}.png`)];
  let loaded = 0;
  await Promise.all(sheets.map((src) => new Promise((resolve) => {
    const img = new Image(); img.onload = img.onerror = () => { loaded += 1; setProgress(0.5 + (loaded / sheets.length) * 0.45); resolve(); }; img.src = `${base}${src}`;
  })));
  board.renderBoard();
  setProgress(1);
  await new Promise((resolve) => setTimeout(resolve, 250));
  sdk.loadingStop();
  showMenu();
  startTimers();
}

startLoading();
boot();
