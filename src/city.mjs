// Reads a repository and gathers what the map needs: files, lines, imports and declarations.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { detect, listFiles, label } from "./detect.mjs";

const BINARY = /\.(png|jpe?g|gif|ico|webp|avif|woff2?|ttf|otf|pdf|zip|gz|mp[34]|wav|ogg|webm|mov|svg|bin|wasm)$/i;
const CODE = /\.[cm]?[jt]sx?$/;
const TRY = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", "/index.ts", "/index.tsx", "/index.js"];
export const LIMIT = 6000; // above this the map keeps the largest

function read(root, file) {
  try {
    const p = path.join(root, file), st = fs.lstatSync(p);
    if (!st.isFile()) return null; // symlink or submodule
    if (BINARY.test(file) || st.size > 20e6) return { lines: 0, src: "" };
    const b = fs.readFileSync(p);
    if (b.subarray(0, 8000).includes(0)) return { lines: 0, src: "" };
    let lines = 1;
    for (let i = b.indexOf(10); i >= 0; i = b.indexOf(10, i + 1)) lines++;
    return { lines, src: CODE.test(file) && b.length < 1e6 ? b.toString() : "" };
  } catch { return null; }
}

export function buildCity(root, opts) {
  const report = detect(root, opts), SAYS = {};
  const needs = new Map(report.stale.map((f) => [`${f.file}:${f.line}`, `${label(f.needs.set)} in ${f.needs.file}`]));
  for (const f of report.found) (SAYS[f.file] ??= []).push({ set: f.set, line: f.line, text: f.text, kind: f.kind, ...(needs.has(`${f.file}:${f.line}`) && { needs: needs.get(`${f.file}:${f.line}`) }) });
  let all = listFiles(root).map((file) => ({ file, ...read(root, file) })).filter((f) => f.lines !== undefined);
  const total = all.length;
  if (total > LIMIT) {
    const keep = new Set([...all].sort((a, b) => (b.file in SAYS) - (a.file in SAYS) || b.lines - a.lines).slice(0, LIMIT));
    all = all.filter((f) => keep.has(f));
  }
  const id = new Map(all.map((f, i) => [f.file, i]));
  const FILES = all.map(({ file, lines, src }) => {
    const imp = new Set();
    for (const m of src.matchAll(/(?:from|import|require\()\s*['"](\.[^'"]+)['"]/g)) {
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1]));
      const hit = TRY.map((e) => base + e).find((p) => id.has(p));
      if (hit) imp.add(id.get(hit));
    }
    return [file, lines, [...imp]];
  });
  let SHA = "";
  try { SHA = execFileSync("git", ["-C", root, "rev-parse", "--short", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { /* no git or no commit */ }
  return { NAME: report.name, SHA, TOTAL: total, FILES, SAYS, ...(opts?.at && { AT: opts.at }) };
}
