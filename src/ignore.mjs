// .dialectignore: files that name a version but rule nothing, such as reports.
// Same syntax as .gitignore: one pattern per line, # comments, ! brings back.
import fs from "node:fs";
import path from "node:path";

export const FILE = ".dialectignore";

function toRegExp(glob) {
  let g = glob.replace(/\/$/, "");
  // a slash at the start or middle anchors the pattern to the root; without one it matches in any folder
  const rooted = g.includes("/");
  g = g.replace(/^\//, "");
  let re = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "\\" && i + 1 < g.length) re += g[++i].replace(/[^\w]/g, "\\$&");
    else if (g.startsWith("**/", i)) { re += "(?:.*/)?"; i += 2; }
    else if (g.startsWith("**", i)) { re += ".*"; i++; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[^\w/]/g, "\\$&");
  }
  // "docs/" matches only what is inside; "docs" matches the file or the folder
  return new RegExp(`^${rooted ? "" : "(?:.*/)?"}${re}${glob.endsWith("/") ? "/" : "(?:/|$)"}`);
}

/** Returns a function that says whether a path is listed. The last matching line decides. */
export function ignorer(text) {
  const rules = text.replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    .map((l) => ({ keep: l.startsWith("!"), glob: l.replace(/^!/, "") }))
    .filter((r) => r.glob.replace(/\//g, ""))
    .map((r) => ({ ...r, re: toRegExp(r.glob) }));
  return (file) => rules.findLast((r) => r.re.test(file))?.keep === false;
}

export function readIgnore(root) {
  try { return ignorer(fs.readFileSync(path.join(root, FILE), "utf8")); } catch (e) {
    if (e.code === "ENOENT") return () => false;
    throw e; // it exists but will not open: better to say so than to pretend there are no exceptions
  }
}
