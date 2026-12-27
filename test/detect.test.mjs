import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { detect, parse, label, dialects } from "../src/detect.mjs";
import { ignorer } from "../src/ignore.mjs";

const BIN = path.join(import.meta.dirname, "../bin/dialect.mjs");
function repo(t, files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dialect-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); }
  return d;
}
const brief = (r) => r.found.map((f) => `${f.file}:${f.line} ${label(f.set)}`).sort();
const one = (t, file, src) => brief(detect(repo(t, { [file]: src }))).map((s) => s.slice(file.length + 1));

test("parse reads the version formats", () => {
  for (const [raw, want] of [["22", "22"], ["v20.11.1", "20"], ["20.x", "20"], ["^22.14.0", "22"], ["~18.2", "18"], [">=20", "20 or later"], [">=18 <21", "18 to 20"], ["18 || 20", "18, 20"], [">= 20", "20 or later"], ["lts/jod", "22"], ["18 - 20", "18 to 20"], ["<23.0.0", "up to 22"], [">22", "23 or later"], [">22.1", "22 or later"], ["^20.19.0 || >=22.12.0", null]])
    want ? assert.equal(label(parse(raw)), want, raw) : assert.ok(!parse(raw).includes(21) && parse(raw).includes(20) && parse(raw).includes(24), raw);
  for (const raw of ["lts/*", "latest", "*", "current"]) assert.equal(parse(raw), "float", raw);
  for (const raw of ["", "abc", "${X}", "workspace:*"]) assert.equal(parse(raw), null, raw);
});

test("a compatible range is not another dialect", () => {
  assert.deepEqual(dialects([parse(">=20"), parse("22")]), [22]);
  assert.deepEqual(dialects([parse(">=22"), parse("20")]).length, 2);
  assert.deepEqual(dialects([parse(">=18"), parse("<21")]).length, 1);
  assert.deepEqual(dialects([]), []);
});

test("version manager files", (t) => {
  assert.deepEqual(one(t, ".nvmrc", "# version\nv22.1.0\n"), ["2 22"]);
  assert.deepEqual(one(t, ".nvmrc", "lts/iron"), ["1 20"]);
  assert.deepEqual(one(t, ".tool-versions", "ruby 3.3\nnodejs 20.1.0\n"), ["2 20"]);
  assert.deepEqual(one(t, "mise.toml", '[tools]\nnode = "24"\n'), ["2 24"]);
  assert.deepEqual(one(t, "netlify.toml", '[build.environment]\n  NODE_VERSION = "18"\n'), ["2 18"]);
});

test("package.json points at the right line", (t) => {
  const s = JSON.stringify({ scripts: { node: "node ." }, engines: { npm: ">=10", node: ">=20" }, volta: { node: "22.1.0" }, devDependencies: { "@types/node": "^18.0.0" } }, null, 2);
  assert.deepEqual(one(t, "package.json", s).map((x) => x.replace(/^\d+ /, "")).sort(), ["18", "20 or later", "22"]);
  const L = s.split("\n");
  for (const f of detect(repo(t, { "package.json": s })).found) assert.ok(L[f.line - 1].includes(f.raw), `line ${f.line}`);
});

test("Dockerfile: variable, platform, stage and lookalike image", (t) => {
  assert.deepEqual(one(t, "Dockerfile", "ARG NODE_VERSION=22.5.1\nFROM --platform=linux/amd64 node:${NODE_VERSION}-slim AS base\nFROM base\n"), ["2 22"]);
  assert.deepEqual(one(t, "api.Dockerfile", "FROM registry.x.com/library/node:20-alpine\n"), ["1 20"]);
  assert.deepEqual(one(t, "Dockerfile", "FROM prom/node-exporter:v1.8\nFROM ruby:3.3\nFROM node:lts-alpine\n"), []);
  assert.deepEqual(one(t, "Dockerfile.dev", "FROM node:jod-slim\n"), ["1 22"]);
});

test("CI: bare, list, matrix, env and comment", (t) => {
  const f = ".github/workflows/ci.yml";
  assert.deepEqual(one(t, f, "        with:\n          node-version: '20.x' # was 18\n"), ["2 20"]);
  assert.deepEqual(one(t, f, "  matrix:\n    node: [18, 20]\n  steps:\n    node-version: ${{ matrix.node }}\n"), ["2 18, 20"]);
  assert.deepEqual(one(t, f, "  matrix:\n    node-version:\n      - 20\n      - 22\n    os: [a]\n  steps:\n    - with:\n        node-version: ${{ matrix.node-version }}\n"), ["2 20, 22"]);
  assert.deepEqual(one(t, f, "env:\n  NODE_VERSION: 24\njobs:\n  node-version: ${{ env.NODE_VERSION }}\n"), ["2 24"]);
  assert.deepEqual(one(t, f, "  # node-version: 16\n  node-version-file: .nvmrc\n"), []);
  assert.deepEqual(one(t, ".gitlab-ci.yml", "image: node:20-bookworm\n"), ["1 20"]);
  assert.deepEqual(one(t, "docker-compose.yml", "services:\n  app:\n    image: node:22\n"), ["3 22"]);
});

test("prose: what is a version and what is not", (t) => {
  const md = (s) => one(t, "README.md", s);
  // Portuguese prose is supported on purpose
  assert.deepEqual(md("Precisa de Node.js 22 e npm."), ["1 22"]);
  assert.deepEqual(md("Requires **Node.js** v20 or later."), ["1 20 or later"]);
  assert.deepEqual(md("Node 18+ works"), ["1 18 or later"]);
  assert.deepEqual(md("Node.js >= 20.11"), ["1 20 or later"]);
  assert.deepEqual(md("Node 3 of 5 in the cluster; node 100% free; nodes 22"), []);
  assert.deepEqual(md('Phrases like "Node 18" or `node 20` do not count. Use Node 22.'), ["1 22"]);
  assert.deepEqual(md("The image started from `node:22.5.1-slim`."), []);
  assert.deepEqual(md("```\nFROM node:18\n```\nUse Node 22."), ["4 22"]);
  assert.deepEqual(md("````md\n```\nx\n```\nNode 18\n````\nNode 22"), ["7 22"]);
});

test("examples, history and moving versions do not count, but are listed", (t) => {
  const r = detect(repo(t, { "examples/a/.nvmrc": "16", "CHANGELOG.md": "Node 14 dropped", ".nvmrc": "lts/*", "README.md": "```\nFROM node:18\n```" }));
  assert.equal(r.found.length, 0);
  assert.equal(r.ignored.length, 4);
  assert.ok(r.agrees);
});

test("a broken file does not stop the reading", (t) => {
  const r = detect(repo(t, { "package.json": "{ broken", ".nvmrc": "22" }));
  assert.deepEqual(brief(r), [".nvmrc:1 22"]);
  assert.equal(r.ignored[0].why, "file I could not read");
});

test("command: exit codes and JSON", (t) => {
  const run = (d, ...a) => spawnSync(process.execPath, [BIN, d, ...a], { encoding: "utf8", env: { ...process.env, CI: "", NO_COLOR: "1" } });
  const ok = repo(t, { ".nvmrc": "8" }), bad = repo(t, { ".nvmrc": "22", Dockerfile: "FROM node:20" });
  const a = run(ok); assert.equal(a.status, 0, "a different machine does not fail"); assert.match(a.stdout, /this machine uses another version/);
  assert.equal(run(bad).status, 1);
  assert.equal(run("/does/not/exist").status, 2);
  assert.equal(run(ok, "--xyz").status, 2);
  const j = JSON.parse(run(bad, "--json", "--no-machine").stdout);
  assert.deepEqual(j.dialects, [20, 22]); assert.equal(j.agrees, false);
  assert.match(run(repo(t, { "a.txt": "" }), "--no-machine").stdout, /does not say which Node to use/);
});

test(".dialectignore matches paths the way .gitignore does", () => {
  const yes = (g, ...f) => f.forEach((x) => assert.ok(ignorer(g)(x), `${g} should match ${x}`));
  const no = (g, ...f) => f.forEach((x) => assert.ok(!ignorer(g)(x), `${g} should not match ${x}`));
  yes("A.md", "A.md", "x/y/A.md"); no("A.md", "BA.md", "A.mdx", "A-md");
  yes("/A.md", "A.md"); no("/A.md", "x/A.md");
  yes("docs/", "docs/a.md", "x/docs/b/c.md"); no("docs/", "docs", "mydocs/a.md");
  yes("docs/a", "docs/a", "docs/a/b.md"); no("docs/a", "x/docs/a", "docs/ab");
  yes("*_RESULTS.md", "TEST_RESULTS.md", "x/A_RESULTS.md"); no("docs/*.md", "docs/a/b.md");
  yes("docs/**/r.md", "docs/r.md", "docs/a/b/r.md"); yes("a/**", "a/b/c"); yes("v?.md", "v1.md"); no("v?.md", "v10.md");
  yes("a+(b).md", "a+(b).md"); yes("  A.md  ", "A.md");
  no("# A.md\n\n!\n/", "A.md", "# A.md");
  no("rel/\n!rel/b.md", "rel/b.md"); yes("rel/\n!rel/b.md", "rel/a.md"); yes("!a.md\na.md", "a.md");
});

test("a listed file does not fail the check, but stays visible", (t) => {
  const files = { ".nvmrc": "22", "REL.md": "Tested on Node.js 20", "docs/x.md": "Use Node.js 18" };
  assert.equal(detect(repo(t, files)).agrees, false);
  const part = detect(repo(t, { ...files, ".dialectignore": "REL.md\n" }));
  assert.equal(part.agrees, false, "listing one does not hide the other");
  const r = detect(repo(t, { ...files, ".dialectignore": "REL.md\ndocs/\n" }));
  assert.ok(r.agrees);
  assert.deepEqual(r.ignored.map((f) => `${f.file} ${f.why}`), ["REL.md listed in .dialectignore", "docs/x.md listed in .dialectignore"]);
});

test("prose: links, ranges and lists read as one phrase", (t) => {
  const md = (s) => one(t, "README.md", s);
  assert.deepEqual(md("[Node.js](https://nodejs.org/en/) version 24 or newer is required."), ["1 24 or later"]);
  assert.deepEqual(md("- [Node.js][node] 22 or later"), ["1 22 or later"]);
  assert.deepEqual(md('<a href="x">Node.js</a> 20'), ["1 20"]);
  assert.deepEqual(md("Ghost supports Node.js 22 and 24."), ["1 22, 24"]);
  assert.deepEqual(md("Compatible with Node 22, 24, and 26"), ["1 22, 24, 26"]);
  assert.deepEqual(md("Node 18, 20 or later"), [`1 ${label(parse("18 || >=20"))}`]);
  assert.deepEqual(md("Node ≥22 ≤26, Yarn 4."), ["1 22 to 26"]);
  assert.deepEqual(md("Node 22.18 or newer, up to 26."), ["1 22 to 26"]);
  assert.deepEqual(md("Node ^22.24.0 || ^24.24.0 || ^26.15.1;"), ["1 22, 24, 26"]);
  assert.deepEqual(md("Use Node 22 and 16 GB of memory, or Node 22 and 8 workers."), ["1 22"]);
  assert.deepEqual(md("Node 22, 2026 edition. Node 22 and npm 10."), ["1 22"]);
});

test("prose: a version left behind is not a rule", (t) => {
  const md = (s, f = "README.md") => one(t, f, s);
  for (const s of ["Removed Node.js 18", "This drops support for Node 18, and more", "Node.js 16 reached End-of-Life", "It does not work on Node 18", "Node.js v16 ➡️ v18", "Não funciona no Node 18", "| 2024-04-19 | 5.8 | Added Node.js 20 |"]) assert.deepEqual(md(s), [], s);
  assert.deepEqual(md("We dropped Node 18 and now require Node 22."), ["1 22"]);
  assert.deepEqual(md("Do not use yarn. Use Node 22."), ["1 22"]);
  assert.deepEqual(md("If you do not have Docker, install Node 22"), ["1 22"]);
  for (const f of ["blog/a.md", "www/_blog/a.mdx", "versioned_docs/v1/a.md", "docs/migration/v3.mdx", "BREAKING-CHANGES.md", "UPGRADING.md"]) assert.deepEqual(md("Node 18", f), [], f);
  assert.deepEqual(md("Node 18", "docs/blogging.md"), ["1 18"]);
});

test("a guide that accepts an older Node than its package fails", (t) => {
  const pkg = (node) => JSON.stringify({ engines: { node } });
  const r = detect(repo(t, { "package.json": pkg(">=26"), "CONTRIBUTING.md": "Node 24 or newer", "a/package.json": pkg(">=22"), "a/README.md": "Node 24+", "b/README.md": "Node 22+", "docs/guide.md": "Node 20+" }));
  assert.deepEqual(r.dialects.length, 1);
  assert.deepEqual(r.stale.map((f) => `${f.file} ${f.set[0]} < ${f.needs.file} ${f.needs.set[0]}`).sort(), ["CONTRIBUTING.md 24 < package.json 26", "b/README.md 22 < package.json 26"]);
  assert.equal(r.agrees, false);
  assert.ok(detect(repo(t, { "package.json": pkg(">=22"), "README.md": "Node 22 or later" })).agrees);
  assert.ok(detect(repo(t, { "package.json": pkg(">=22"), "README.md": "Node 24 or later" })).agrees, "asking for more is safe");
  const cli = spawnSync(process.execPath, [BIN, repo(t, { "package.json": pkg(">=26"), "README.md": "Node 24+" }), "--no-machine"], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
  assert.equal(cli.status, 1); assert.match(cli.stdout, /README\.md:1 accepts 24 or later, but package\.json:1 needs 26 or later/);
});
