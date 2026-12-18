import { FEATURES } from "./features.js";

const MAX_EVENTS = FEATURES.diagnosticsMaxEvents;
export const sessionBorn = Date.now();
const sessionId = globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const events = [];
const once = new Set();
export const diagnosticsEnabled = () => Boolean(FEATURES.diagnostics && (new URLSearchParams(location.search).get("debug") === "1"));

export function track(name, payload = {}) {
  if (!FEATURES.diagnostics) return;
  events.push({ name, timestamp: Date.now(), sessionId, ...payload });
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
}
export function trackOnce(name, payload = {}) {
  if (once.has(name)) return;
  once.add(name);
  track(name, payload);
}
export const elapsedSeconds = () => Math.floor((Date.now() - sessionBorn) / 1000);

export function exportDiagnostics() {
  return diagnosticsEnabled() ? JSON.stringify({ sessionId, events: [...events] }, null, 2) : null;
}

export function diagnosticsEvents() {
  return diagnosticsEnabled() ? events.map((event) => ({ ...event })) : [];
}

export function installDiagnosticsPanel() {
  if (!diagnosticsEnabled() || document.getElementById("diagnostics-copy")) return;
  const button = document.createElement("button");
  button.id = "diagnostics-copy";
  button.type = "button";
  button.textContent = "Copy diagnostics";
  Object.assign(button.style, { position: "fixed", zIndex: 1000, right: "8px", bottom: "8px", padding: "6px 10px", fontSize: "12px", background: "#4a1d5c" });
  button.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(exportDiagnostics()); button.textContent = "Copied"; }
    catch { button.textContent = "Clipboard unavailable"; }
    setTimeout(() => { button.textContent = "Copy diagnostics"; }, 1500);
  });
  document.body.append(button);
}
