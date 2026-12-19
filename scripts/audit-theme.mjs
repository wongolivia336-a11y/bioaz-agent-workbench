import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const readTokens = (path) => new Map(
  [...read(path).matchAll(/^\s*--bioaz-([\w-]+):\s*([^;]+);/gm)].map(([, name, value]) => [name, value.trim()]),
);
const tokens = readTokens("styles/tokens.css");

function color(name, seen = new Set()) {
  assert(!seen.has(name), "Circular color alias " + name);
  seen.add(name);
  const value = tokens.get(name);
  assert(value, "Missing " + name);
  const alias = value.match(/^var\(--bioaz-([\w-]+)\)$/);
  if (alias) return color(alias[1], seen);
  assert.match(value, /^#[\da-f]{6}$/i, name + " must resolve to a solid sRGB color");
  return value.toLowerCase();
}

function channels(hex) {
  return hex.slice(1).match(/../g).map((v) => Number.parseInt(v, 16));
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

// Only static text/background pairs. Alpha blending and actual focus states need a browser.
const pairs = [
  ["text-primary", "surface"], ["text-secondary", "surface"],
  ["text-tertiary", "surface"], ["text-tertiary", "canvas"],
  ["text-tertiary", "surface-subtle"], ["text-selected", "surface-selected"],
  ["text-inverse", "action-primary"], ["text-inverse", "action-primary-hover"],
  ["brand-primary", "brand-soft"], ["brand-primary", "surface"],
  ...["neutral", "running", "warning", "success", "danger"].map((tone) => ["status-" + tone, "status-" + tone + "-soft"]),
  ...["added", "changed", "removed"].map((state) => ["diff-" + state, "diff-" + state + "-soft"]),
];
for (const [ink, paper] of pairs) {
  const a = luminance(color(ink));
  const b = luminance(color(paper));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  console.log(ink, "on", paper, ratio.toFixed(2));
  assert(ratio >= 4.5, ink + " on " + paper + " is below 4.5:1");
}

for (const [key, value] of tokens) {
  if (!key.endsWith("-rgb")) continue;
  const base = key === "brand-rgb" ? "brand-primary" : key.slice(0, -4);
  assert.deepEqual(value.split(",").map(Number), channels(color(base)), key + " does not match " + base);
}
for (const asset of ["bioaz-logo", "bioaz-logo-blur"]) {
  const fills = new Set(read("public/logo/" + asset + ".svg").toLowerCase().match(/#[0-9a-f]{6}/g));
  assert.deepEqual(fills, new Set([color("brand-primary"), color("brand-ink")]), asset + " uses a different palette");
}
const preview = readTokens("public/prototypes/dmpk-rules/styles.css");
assert(preview.has("brand-primary"));
for (const [name, value] of preview) {
  assert.equal(value, tokens.get(name), "Standalone preview differs for " + name);
}
console.log(pairs.length + " text/background pairs, logo variants, RGB aliases and standalone preview verified.");
