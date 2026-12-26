// Acha, sozinho, todo lugar de um repositório que diz qual Node usar.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parse, label, dialects } from "./versions.mjs";

export { label, dialects, parse };

const SKIP = /(^|\/)(node_modules|vendor|dist|build|coverage|\.git|\.next|\.venv|venv)\//;
// lugares em que uma versão é amostra ou história, não regra
const SAMPLE = /(^|\/)(fixtures?|__fixtures__|__tests__|tests?|testdata|examples?|samples?|templates?)\//i;
const HISTORY = /(^|\/)(change(log|s)|history|releases?|news|migrat\w*)[^/]*\.(md|mdx|rst|txt)$/i;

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
// tira comentário de linha, sem quebrar um # dentro de aspas
const bare = (l) => l.replace(/(^|\s)#(?=([^"']*["'][^"']*["'])*[^"']*$).*$/, "");

// ---------- leitores: cada um devolve [{line, raw, text, kind}] ----------

const oneLine = (kind) => (src) => {
  const i = src.split(/\r?\n/).findIndex((l) => bare(l).trim());
  if (i < 0) return [];
  const raw = bare(src.split(/\r?\n/)[i]).trim();
  return [{ line: i + 1, raw, text: raw, kind }];
};

function toolVersions(src) {
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = /^\s*(?:nodejs|node)\s+(\S+)/.exec(bare(l));
    return m ? [{ line: i + 1, raw: m[1], text: cut(l), kind: "gerenciador" }] : [];
  });
}

function toml(src) {
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = /^\s*(?:"?node(?:js)?"?|NODE_VERSION)\s*=\s*\[?\s*["']([^"']+)["']/.exec(bare(l)) ||
      /\bNODE_VERSION\s*=\s*["']([^"']+)["']/.exec(bare(l));
    return m ? [{ line: i + 1, raw: m[1], text: cut(l), kind: "ambiente" }] : [];
  });
}

function packageJson(src) {
  const pkg = JSON.parse(src), lines = src.split(/\r?\n/), out = [];
  // procura a chave só depois do bloco a que ela pertence
  const add = (block, key, raw, kind) => {
    if (typeof raw !== "string") return;
    const from = Math.max(0, lines.findIndex((l) => l.includes(`"${block}"`)));
    let i = lines.findIndex((l, n) => n >= from && l.includes(`"${key}"`) && l.includes(raw));
    if (i < 0) i = from;
    out.push({ line: i + 1, raw, text: cut(lines[i].replace(/,\s*$/, "")), kind });
  };
  add("engines", "node", pkg.engines?.node, "engines");
  add("volta", "node", pkg.volta?.node, "gerenciador");
  for (const r of [pkg.devEngines?.runtime].flat()) if (r?.name === "node") add("devEngines", "version", r.version, "engines");
  for (const b of ["dependencies", "devDependencies"]) add(b, "@types/node", pkg[b]?.["@types/node"], "tipos");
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
    return m && !m[1].includes("$") ? [{ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "imagem" }] : [];
  });
}

/** Lê o valor de uma chave YAML: solto, [lista] ou lista em linhas abaixo. */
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
      // "node-version:" sem valor é a definição de um parâmetro, não uma escolha
      if (vals.length && !vals.some((v) => v.includes("${{"))) out.push({ line: line + 1, raw: join(vals), text: cut(lines[line]), kind: "ci" });
    } else if (/^\s*(?:-\s+)?(?:image|container)\s*:/.test(b)) {
      const m = IMAGE.exec(b);
      if (m && !m[1].includes("$")) out.push({ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "imagem" });
    }
  });
  return out;
}

const PROSE = /\bnode(?:\.?js)?\b[\s*_`:]*(?:(?:version|versão|versao|lts)\b[\s*_`:]*)?(>=|≥|>|\^|~)?\s*(v?\d{1,2}(?:\.(?:\d+|x))*)(?![\w%]|\.\d)(\s*\+|\s*(?:or|and|ou|e)\s+(?:later|newer|higher|above|up|superior(?:es)?|mais|acima|posterior(?:es)?))?/gi;

function markdown(src) {
  const out = [], seen = [];
  let fence = null;
  src.split(/\r?\n/).forEach((l, i) => {
    const f = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(l);
    if (f) { if (!fence) fence = f[1]; else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null; return; }
    const code = fence || /^( {4}|\t)/.test(l);
    if (code) {
      const m = IMAGE.exec(l) || /node-version\s*:\s*["']?(\d[\w.]*)/.exec(l) || /\bnode(?:\.js)?\s+v?(\d{2}\b)/i.exec(l);
      if (m && /^\d/.test(m[1])) seen.push({ line: i + 1, raw: tag(m[1]), text: cut(l), kind: "texto", why: "dentro de exemplo" });
      return;
    }
    // trechos entre aspas ou crases são citação, não regra
    const quoted = [...l.matchAll(/"[^"]*"|“[^”]*”|`[^`]*`/g)].map((q) => [q.index, q.index + q[0].length]);
    const badge = /img\.shields\.io|badge/i.test(l);
    for (const m of l.matchAll(PROSE)) {
      const major = parseInt(m[2].replace(/^v/i, ""), 10);
      if (major < 4 || major > 40 || (major < 10 && !/js/i.test(m[0]))) continue; // "node 3 de 5" não é versão
      const op = m[3] ? ">=" : m[1] === "≥" ? ">=" : m[1] || "";
      // só a frase onde a versão aparece
      const a = Math.max(l.lastIndexOf(". ", m.index) + 1, 0), z = l.slice(m.index + m[0].length).search(/[.;](\s|$)/);
      out.push({ line: i + 1, raw: op + m[2], text: tidy(l.slice(a, z < 0 ? undefined : m.index + m[0].length + z + 1)), kind: badge ? "selo" : "texto", ...(/^node:\d/i.test(m[0]) ? { why: "imagem citada no texto" } : quoted.some(([a, z]) => m.index >= a && m.index < z) && { why: "citação" }) });
    }
  });
  return [...out, ...seen];
}

const READERS = [
  [/(^|\/)\.(nvmrc|node-version)$/, oneLine("gerenciador")],
  [/(^|\/)\.tool-versions$/, toolVersions],
  [/(^|\/)(\.?mise(\.[\w-]+)?|netlify)\.toml$/, toml],
  [/(^|\/)package\.json$/, packageJson],
  [/(^|\/)([\w.-]*\.)?(Dockerfile|Containerfile)(\.[\w-]+)?$/i, dockerfile],
  [/(^|\/)(\.github\/(workflows|actions)\/.+|\.gitlab-ci|\.circleci\/.+|(docker-)?compose[\w.-]*|azure-pipelines|bitbucket-pipelines|render)\.ya?ml$/, yaml],
  [/\.(md|mdx)$/i, markdown],
];

/**
 * Lê um repositório. Devolve:
 *  found    o que conta: {file, line, set, raw, text, kind}, um por arquivo e versão
 *  ignored  achados que não contam, com o motivo em `why`
 *  dialects menor lista de versões que atende a todos
 */
export function detect(root, { machine = false } = {}) {
  const found = [], ignored = [], files = listFiles(root);
  for (const file of files) {
    const read = READERS.find(([re]) => re.test(file))?.[1];
    if (!read) continue;
    let src, hits;
    try { src = fs.readFileSync(path.join(root, file), "utf8"); } catch { continue; } // link quebrado, submódulo
    try { hits = read(src); } catch { ignored.push({ file, line: 1, raw: "", text: "", kind: "", why: "arquivo que não consegui ler" }); continue; }
    const mine = [];
    for (const h of hits) {
      const set = parse(h.raw), item = { file, ...h };
      const why = h.why || (SAMPLE.test(file) ? "pasta de exemplo ou teste" : HISTORY.test(file) ? "histórico" : set === "float" ? "versão que muda sozinha" : !set ? "não parece versão" : null);
      if (why) ignored.push({ ...item, why }); else mine.push({ ...item, set });
    }
    // o mesmo arquivo repetindo a mesma versão conta uma vez; texto corrido vale mais que selo
    mine.sort((a, b) => (a.kind === "selo") - (b.kind === "selo") || a.line - b.line);
    const seen = new Set();
    for (const h of mine) { const k = h.set.join(); if (!seen.has(k)) { seen.add(k); found.push(h); } }
  }
  const repo = dialects(found.map((f) => f.set));
  const all = [...found];
  if (machine) {
    const v = process.version;
    all.push({ file: "esta máquina", line: 0, raw: v, text: `node -v responde ${v}`, kind: "máquina", set: parse(v) });
  }
  return { name: path.basename(path.resolve(root)), found: all, ignored, dialects: dialects(all.map((f) => f.set)), agrees: repo.length < 2, files: files.length };
}
