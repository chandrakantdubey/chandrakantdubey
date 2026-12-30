import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dist = "dist";
const html = readFileSync(join(dist, "index.html"), "utf8");
const files = readdirSync(join(dist, "assets"));
const gz = (name) => gzipSync(readFileSync(join(dist, "assets", name)), { level: 9 }).length;
const kib = (n) => Math.round((n / 1024) * 10) / 10;

// Walk the static import graph from the entry script: this is what a first visit must download.
const entry = html.match(/<script[^>]+src="\/assets\/([^"]+\.js)"/)?.[1];
assert.ok(entry, "index.html must reference an entry module");
const seen = new Set();
(function visit(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const src = readFileSync(join(dist, "assets", name), "utf8");
  for (const m of src.matchAll(/(?:\bfrom\s*|(?:^|[;\n])\s*import\s*)["']\.\/([^"']+\.js)["']/g)) visit(m[1]);
})(entry);

const initial = [...seen].reduce((sum, n) => sum + gz(n), 0);
const css = files.filter((f) => f.endsWith(".css")).reduce((s, f) => s + gz(f), 0);
console.log(`initial JS: ${kib(initial)} KiB gzip across ${seen.size} file(s), CSS: ${kib(css)} KiB gzip`);
assert.ok(initial <= 110 * 1024, `Initial JS ${kib(initial)} KiB exceeds the 110 KiB budget. Keep three.js and stations lazy.`);
assert.ok(css <= 30 * 1024, `CSS ${kib(css)} KiB exceeds the 30 KiB budget.`);

// three.js must never be in the initial download.
for (const n of seen) {
  const src = readFileSync(join(dist, "assets", n), "utf8");
  assert.ok(!/WebGLRenderer/.test(src), `${n} contains three.js but is loaded eagerly`);
}
console.log("bundle budget ok");
