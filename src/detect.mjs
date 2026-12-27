// Finds every place in a repository that says which Node to use.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parse, label, dialects } from "./versions.mjs";
import { readIgnore, FILE as IGNORE } from "./ignore.mjs";

export { label, dialects, parse };

const SKIP = /(^|\/)(node_modules|vendor|dist|build|coverage|\.git|\.next|\.venv|venv)\//;
// places where a version is a sample or history, not a rule
const SAMPLE = /(^|\/)(fixtures?|__fixtures__|__tests__|tests?|testdata|examples?|samples?|templates?)\//i;
const HISTORY = /(^|\/)((breaking[-_ ]?)?change(log|s)|history|releases?|news|migrat\w*|upgrad\w*)[^/]*\.(md|mdx|rst|txt)$|(^|\/)(_?blog|_?posts|versioned_docs|archived?|changelogs?|releases|migrations?|upgrad\w*)\/.*\.(md|mdx|rst|txt)$/i;
// files that tell people how to work on the package next to them
const GUIDE = /(^|\/)(readme|contributing|develop\w*|install\w*|setup|agents|claude)(\.[\w-]+)?\.mdx?$/i;

export function listFiles(root) {
  try {
    return execFileSync("git", ["-C", root, "ls-files", "-z"], { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 })
      .toString().split("\0").filter((f) => f && !SKIP.test(f));
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
        const p = dir ? `${dir}/${e.name}` : e.name;
        if (SKIP.test(p + "/")) continue;
        if (e.isDirectory()) walk(p); else if (e.isFile()) out.push(p);
      }
    };
    walk("");
    return out;
  }
}

const cut = (s) => { const t = s.trim(); return t.length > 120 ? t.slice(0, 117) + "..." : t; };
const tidy = (s) => cut(s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^[\s>#]+|[*`]|(?<!\w)_|_(?!\w)/g, "").replace(/\s+/g, " "));
// strips a line comment, but not a # inside quotes
const bare = (l) => l.replace(/(^|\s)#(?=([^"']*["'][^"']*["'])*[^"']*$).*$/, "");

// ---------- readers: each returns [{line, raw, text, kind}] ----------

const oneLine = (kind) => (src) => {
  const i = src.split(/\r?\n/).findIndex((l) => bare(l).trim());
  if (i < 0) return [];
  const raw = bare(src.split(/\r?\n/)[i]).trim();
  return [{ line: i + 1, raw, text: raw, kind }];
};

function toolVersions(src) {
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = /^\s*(?:nodejs|node)\s+(\S+)/.exec(bare(l));
    return m ? [{ line: i + 1, raw: m[1], text: cut(l), kind: "manager" }] : [];
  });
}

function toml(src) {
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = /^\s*(?:"?node(?:js)?"?|NODE_VERSION)\s*=\s*\[?\s*["']([^"']+)["']/.exec(bare(l)) ||
      /\bNODE_VERSION\s*=\s*["']([^"']+)["']/.exec(bare(l));
    return m ? [{ line: i + 1, raw: m[1], text: cut(l), kind: "env" }] : [];
  });
}

function packageJson(src) {
  const pkg = JSON.parse(src), lines = src.split(/\r?\n/), out = [];
  // look for the key only after the block it belongs to
  const add = (block, key, raw, kind) => {
    if (typeof raw !== "string") return;
    const from = Math.max(0, lines.findIndex((l) => l.includes(`"${block}"`)));
    let i = lines.findIndex((l, n) => n >= from && l.includes(`"${key}"`) && l.includes(raw));
    if (i < 0) i = from;
    out.push({ line: i + 1, raw, text: cut(lines[i].replace(/,\s*$/, "")), kind });
  };
  add("engines", "node", pkg.engines?.node, "engines");
  add("volta", "node", pkg.volta?.node, "manager");
  for (const r of [pkg.devEngines?.runtime].flat()) if (r?.name === "node") add("devEngines", "version", r.version, "engines");
  for (const b of ["dependencies", "devDependencies"]) add(b, "@types/node", pkg[b]?.["@types/node"], "types");
  return out;
}

const IMAGE = /(?:^|[\s"'=/])(?:cimg\/|circleci\/)?node:([\w.${}-]+)/;
const tag = (t) => {
  const m = /^v?(\d+(?:\.\d+)*)/.exec(t);
  if (m) return m[1];
  const name = t.split("-")[0];
  return parse(`lts/${name}`) !== null ? `lts/${name}` : "latest";
};

function dockerfile(src) {
  const args = {};
  return src.split(/\r?\n/).flatMap((l, i) => {
    const a = /^\s*ARG\s+(\w+)=["']?([^"'\s]+)/i.exec(l);
    if (a) args[a[1]] = a[2];
    if (!/^\s*FROM\s/i.test(l)) return [];
    const full = l.replace(/\$\{?(\w+)(?::-([^}]*))?\}?/g, (all, k, d) => args[k] ?? d ?? all);
    const m = IMAGE.exec(full);
    return m && !m[1].includes("$") ? [{ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "image" }] : [];
  });
}

/** Reads a YAML key's value: bare, [list], or a list on the lines below. */
function yamlValue(lines, i) {
  const m = /^(\s*(?:-\s+)?)["']?[\w-]+["']?\s*:\s*(.*)$/.exec(bare(lines[i]));
  const v = m[2].trim();
  if (v.startsWith("[")) {
    let s = v;
    for (let j = i + 1; !s.includes("]") && j < lines.length; j++) s += " " + bare(lines[j]).trim();
    return s.replace(/[[\]]/g, "").split(",").map((x) => x.trim()).filter(Boolean);
  }
  if (v) return [v];
  const out = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = bare(lines[j]);
    if (!l.trim()) continue;
    const it = /^(\s*)-\s+(.+)$/.exec(l);
    if (!it || it[1].length < m[1].length) break;
    out.push(it[2].trim());
  }
  return out;
}

function yaml(src) {
  const lines = src.split(/\r?\n/), out = [];
  const join = (vals) => vals.map((v) => v.replace(/^["']|["']$/g, "")).join(" || ");
  lines.forEach((l, i) => {
    const b = bare(l);
    if (/^\s*(?:-\s+)?["']?(?:node-version|node_version|NODE_VERSION)["']?\s*:/.test(b)) {
      let vals = yamlValue(lines, i), line = i;
      const ref = /\$\{\{\s*(?:matrix|env)\.([\w-]+)\s*\}\}/.exec(vals.join(" "));
      if (ref) {
        line = lines.findIndex((x) => new RegExp(`^\\s*(?:-\\s+)?["']?${ref[1]}["']?\\s*:`).test(bare(x)) && !x.includes("${{"));
        if (line < 0) return;
        vals = yamlValue(lines, line);
      }
      // "node-version:" with no value defines a parameter; it is not a choice
      if (vals.length && !vals.some((v) => v.includes("${{"))) out.push({ line: line + 1, raw: join(vals), text: cut(lines[line]), kind: "ci" });
    } else if (/^\s*(?:-\s+)?(?:image|container)\s*:/.test(b)) {
      const m = IMAGE.exec(b);
      if (m && !m[1].includes("$")) out.push({ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "image" });
    }
  });
  return out;
}

// prose is read in steps: "Node", its first version, then "or later", an upper limit, or more versions
const V = String.raw`(v?\d{1,2}(?:\.(?:\d+|x))*)(?![\w%]|\.\d|\/\d)`;
const HEAD = new RegExp(String.raw`\bnode(?:\.?js)?\b[\s*_${"`"}:]*(?:(?:at\s+)?(?:version|versão|versao|lts)\b[\s*_${"`"}:]*)?(>=|≥|>|\^|~)?\s*${V}`, "gi");
const LATER = /(\s*\+|\s*(?:or|and|ou|e)\s+(?:later|newer|higher|above|up|superior(?:es)?|mais|acima|posterior(?:es)?)\b)/iy;
const UPTO = new RegExp(String.raw`,?\s*(?:(?:and|e)\s+)?(?:(<=|≤|<)|up to|até)\s*${V}`, "iy");
// a number with a unit is not a version: "Node 22 and 16 GB"
const MORE = new RegExp(String.raw`(?:\s*(?:,|\/|&|\\?\|\\?\|)\s*(?:(?:and|or|e|ou)\s+)?|\s+(?:and|or|e|ou)\s+)(>=|≥|\^|~)?${V}(?!\s*(?:[kmg]i?b|ms|cores?|v?cpus?|workers?|threads?|files?|tests?|other|more|min\w*|sec\w*|hours?|days?|years?|packages?|times)\b)`, "iy");

/** From the first version on, reads the whole phrase. Returns the range and where it ends. */
function phrase(l, m) {
  const next = (re) => { re.lastIndex = end; const k = re.exec(l); if (k) end = re.lastIndex; return k; };
  const major = (v) => parseInt(v.replace(/^v/i, ""), 10);
  let end = m.index + m[0].length, op = m[1], v = m[2];
  const out = [];
  for (;;) {
    let part = (next(LATER) || op === "≥" ? ">=" : op || "") + v;
    if (/^>/.test(part)) { const u = next(UPTO); if (u) part += ` ${u[1] === "<" ? "<" : "<="}${u[2]}`; }
    out.push(part);
    const at = end, k = next(MORE);
    if (!k || major(k[2]) < 4 || major(k[2]) > 40) { end = at; break; }
    [, op, v] = k;
  }
  return { raw: out.join(" || "), end };
}

// words that say a version was left behind, on either side of it
const GONE_BEFORE = /\b(remov\w+|drop(s|ped|ping)?|no longer|deprecat\w+|(does|do|did|is|are|will)(n['’]t| not)|cannot|can['’]t|não|sem suporte)\b[^,;]*$/i;
const GONE_AFTER = /^[^,;.]{0,30}?(end[- ]of[- ]life|\bEOL\b|no longer|deprecated|unsupported|(is|are)(n['’]t| not) supported|➡|→|->|não é mais)/i;
const gone = (l, a, z) => GONE_BEFORE.test(l.slice(0, a).split(/[.;,]\s|\brequir\w*|\bneeds?\b|\bnow\b/i).pop()) || GONE_AFTER.test(l.slice(z));
// a table row with a date is a log entry
const LOG = /^\s*\|.*\b(19|20)\d\d-\d\d(-\d\d)?\b/;

function markdown(src) {
  const out = [], seen = [];
  let fence = null;
  src.split(/\r?\n/).forEach((l, i) => {
    const f = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(l);
    if (f) { if (!fence) fence = f[1]; else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null; return; }
    const code = fence || /^( {4}|\t)/.test(l);
    if (code) {
      const m = IMAGE.exec(l) || /node-version\s*:\s*["']?(\d[\w.]*)/.exec(l) || /\bnode(?:\.js)?\s+v?(\d{2}\b)/i.exec(l);
      if (m && /^\d/.test(m[1])) seen.push({ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "prose", why: "inside an example" });
      return;
    }
    const badge = /img\.shields\.io|badge/i.test(l);
    // links and tags leave only their text, so "[Node.js](url) version 24" reads as a phrase
    l = l.replace(/!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1").replace(/<\/?[a-z][^>]*>/gi, "");
    // text in quotes or backticks is a quotation, not a rule
    const quoted = [...l.matchAll(/"[^"]*"|“[^”]*”|`[^`]*`/g)].map((q) => [q.index, q.index + q[0].length]);
    for (const m of l.matchAll(HEAD)) {
      const major = parseInt(m[2].replace(/^v/i, ""), 10);
      if (major < 4 || major > 40 || (major < 10 && !/js/i.test(m[0]))) continue; // "node 3 of 5" is not a version
      const { raw, end } = phrase(l, m);
      // only the sentence that holds the version
      const a = Math.max(l.lastIndexOf(". ", m.index) + 1, 0), z = l.slice(end).search(/[.;](\s|$)/);
      out.push({ line: i + 1, raw, text: tidy(l.slice(a, z < 0 ? undefined : end + z + 1)), kind: badge ? "badge" : "prose", ...(/^node:\d/i.test(m[0]) ? { why: "image named in prose" } : quoted.some(([a, z]) => m.index >= a && m.index < z) ? { why: "quotation" } : LOG.test(l) ? { why: "history" } : gone(l, m.index, end) && { why: "version left behind" }) });
    }
  });
  return [...out, ...seen];
}

const READERS = [
  [/(^|\/)\.(nvmrc|node-version)$/, oneLine("manager")],
  [/(^|\/)\.tool-versions$/, toolVersions],
  [/(^|\/)(\.?mise(\.[\w-]+)?|netlify)\.toml$/, toml],
  [/(^|\/)package\.json$/, packageJson],
  [/(^|\/)([\w.-]*\.)?(Dockerfile|Containerfile)(\.[\w-]+)?$/i, dockerfile],
  [/(^|\/)(\.github\/(workflows|actions)\/.+|\.gitlab-ci|\.circleci\/.+|(docker-)?compose[\w.-]*|azure-pipelines|bitbucket-pipelines|render)\.ya?ml$/, yaml],
  [/\.(md|mdx)$/i, markdown],
];

/**
 * Reads a repository. Returns:
 *  found    what counts: {file, line, set, raw, text, kind}, one per file and version
 *  ignored  findings that do not count, with the reason in `why`
 *  dialects smallest list of versions that satisfies everyone
 *  stale    guides that accept an older Node than their package does: {...finding, needs}
 */
export function detect(root, { machine = false } = {}) {
  const found = [], ignored = [], files = listFiles(root), marked = readIgnore(root);
  for (const file of files) {
    const read = READERS.find(([re]) => re.test(file))?.[1];
    if (!read) continue;
    let src, hits;
    try { src = fs.readFileSync(path.join(root, file), "utf8"); } catch { continue; } // broken link, submodule
    try { hits = read(src); } catch { ignored.push({ file, line: 1, raw: "", text: "", kind: "", why: "file I could not read" }); continue; }
    const mine = [];
    for (const h of hits) {
      const set = parse(h.raw), item = { file, ...h };
      const why = h.why || (marked(file) ? `listed in ${IGNORE}` : null) || (SAMPLE.test(file) ? "example or test folder" : HISTORY.test(file) ? "history" : set === "float" ? "moving version" : !set ? "not a version" : null);
      if (why) ignored.push({ ...item, why }); else mine.push({ ...item, set });
    }
    // a file repeating the same version counts once; prose beats a badge
    mine.sort((a, b) => (a.kind === "badge") - (b.kind === "badge") || a.line - b.line);
    const seen = new Set();
    for (const h of mine) { const k = h.set.join(); if (!seen.has(k)) { seen.add(k); found.push(h); } }
  }
  const repo = dialects(found.map((f) => f.set));
  // "24 or later" and ">=26" share versions, but whoever follows the guide on 24 is below the minimum
  const engines = new Map(found.filter((f) => f.kind === "engines").map((f) => [path.posix.dirname(f.file), f])), stale = [];
  for (const f of found) {
    if (f.kind !== "prose" || !GUIDE.test(f.file)) continue;
    let dir = path.posix.dirname(f.file);
    while (!engines.has(dir) && dir !== ".") dir = path.posix.dirname(dir);
    const needs = engines.get(dir);
    if (needs && f.set[0] < needs.set[0] && f.set.some((n) => needs.set.includes(n))) stale.push({ ...f, needs });
  }
  const all = [...found];
  if (machine) {
    const v = process.version;
    all.push({ file: "this machine", line: 0, raw: v, text: `node -v says ${v}`, kind: "machine", set: parse(v) });
  }
  return { name: path.basename(path.resolve(root)), found: all, ignored, dialects: dialects(all.map((f) => f.set)), stale, agrees: repo.length < 2 && !stale.length, files: files.length };
}
