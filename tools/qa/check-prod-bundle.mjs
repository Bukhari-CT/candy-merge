// Fails if test-only code is present in a production bundle. Usage: node tools/qa/check-prod-bundle.mjs dist dist-playgama
import fs from "node:fs"; import path from "node:path";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
let bad = 0;
for (const dir of process.argv.slice(2)) for (const f of walk(dir).filter((x) => /\.(js|html)$/.test(x))) { const t = fs.readFileSync(f, "utf8"); for (const needle of ["forceDefeat", "window.__sm", "test-hooks"]) if (t.includes(needle)) { bad += 1; console.log(`FOUND ${needle} in ${f}`); } }
console.log(bad ? "FAIL: test hooks leaked into a production bundle" : "OK: no test hooks in the production bundles"); process.exit(bad ? 1 : 0);
