// Catches undefined references (like a missing import) and unused variables. Both are warnings, so lint never blocks a build on style.
const browser = Object.fromEntries(["window", "document", "navigator", "localStorage", "sessionStorage", "location", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "Image", "Audio", "AudioContext", "webkitAudioContext", "URLSearchParams", "console", "fetch", "innerWidth", "innerHeight", "getSelection", "visualViewport", "crypto", "CustomEvent", "Event", "HTMLElement", "Math", "JSON", "Date", "Promise", "Set", "Map", "Intl", "Object", "Array", "Number", "String", "Boolean", "Error", "Symbol", "WeakMap", "navigator"].map((n) => [n, "readonly"]));
export default [
  { ignores: ["dist/**", "dist-*/**", "submission/**", "node_modules/**"] },
  {
    files: ["src/**/*.js"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...browser, __PLATFORM__: "readonly", __GAMEMONETIZE_GAME_ID__: "readonly" } },
    rules: { "no-undef": "warn", "no-unused-vars": ["warn", { args: "none", caughtErrors: "none" }] },
  },
];
