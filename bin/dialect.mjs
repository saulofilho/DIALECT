#!/usr/bin/env node
import fs from "node:fs";
import { parseArgs, styleText } from "node:util";
import { detect, label } from "../src/detect.mjs";
import { makePage, MARK } from "../src/page.mjs";

const HELP = `dialect [folder]

Shows where a repository disagrees with itself about the Node version.

  --map           write the city to one HTML file that opens without a server
  --out FILE      name of that file (default: dialect-<repository>.html)
  --json          output for other programs
  --no-machine    leave out the Node installed here (default in CI)
  --help          this help

Exit code: 0 if the repository agrees, 1 if it disagrees, 2 if something failed.
This machine's version is shown, but never changes the exit code on its own.
Files listed in .dialectignore do not count.`;

const fail = (msg) => { console.error(msg); process.exit(2); };
let opt, pos;
try {
  ({ values: opt, positionals: pos } = parseArgs({ allowPositionals: true, options: { json: { type: "boolean" }, map: { type: "boolean" }, out: { type: "string" }, "no-machine": { type: "boolean" }, help: { type: "boolean", short: "h" } } }));
} catch (e) { fail(`${e.message}\n\n${HELP}`); }
if (opt.help) { console.log(HELP); process.exit(0); }
const root = pos[0] ?? ".";
if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) fail(`Folder not found: ${root}`);

const machine = !opt["no-machine"] && !process.env.CI;
if (opt.map || opt.out !== undefined) {
  const { city, page } = makePage(root, { machine });
  if (!city.FILES.length) fail("There are no files to draw.");
  const out = opt.out || `dialect-${city.NAME}.html`;
  // never write over a file that is not one of our maps
  if (fs.existsSync(out) && !(fs.statSync(out).isFile() && fs.readFileSync(out, "utf8").includes(MARK))) fail(`${out} already exists and is not a dialect map. Pick another name with --out.`);
  try { fs.writeFileSync(out, page); } catch (e) { fail(`Could not write ${out}: ${e.message}`); }
  console.log(`Map of ${city.NAME} written to ${out} (${city.FILES.length} files)`);
  process.exit(0);
}

const r = detect(root, { machine });
process.exitCode = r.agrees ? 0 : 1;
if (opt.json) console.log(JSON.stringify(r, null, 2));
else {
  const c = (f, s) => styleText(f, s), HUE = ["yellow", "red", "magenta", "cyan", "green"];
  const n = r.dialects.length, say = [];
  if (!r.found.some((f) => f.line)) say.push(`${r.name} does not say which Node to use.`);
  else {
    say.push(n === 1 ? `${r.name} speaks one language: Node ${r.dialects[0]}` : `${r.name} speaks ${c("bold", `${n} dialects`)} of Node`, "");
    const groups = new Map();
    for (const f of r.found) { const k = label(f.set); groups.has(k) ? groups.get(k).push(f) : groups.set(k, [f]); }
    const w = Math.max(...[...groups.keys()].map((k) => k.length)) + 2;
    [...groups].sort((a, b) => b[1].length - a[1].length).forEach(([k, fs], i) => fs.forEach((f, j) =>
      say.push((j ? " ".repeat(w) : c(HUE[i % HUE.length], k.padEnd(w))) + f.file + (f.line ? c("dim", `:${f.line}`) : "") + c("dim", `  ${f.text}`))));
    if (r.stale.length) {
      say.push("", c("red", "Minimum out of date:"));
      for (const f of r.stale) say.push(`  ${f.file}:${f.line} accepts ${label(f.set)}, but ${f.needs.file}:${f.needs.line} needs ${label(f.needs.set)}`);
    }
    if (!r.agrees) say.push("", c("red", "The repository disagrees with itself."));
    else if (n > 1) say.push("", "The repository agrees, but this machine uses another version.");
  }
  if (r.ignored.length) {
    say.push("", c("dim", "Not counted:"));
    for (const f of r.ignored.slice(0, 6)) say.push(c("dim", `  ${f.file}:${f.line}  ${f.raw}  ${f.why}`));
    if (r.ignored.length > 6) say.push(c("dim", `  and ${r.ignored.length - 6} more; use --json to see them all`));
  }
  console.log(say.join("\n"));
}
