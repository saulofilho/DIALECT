import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { detect, parse, label, dialects } from "../src/detect.mjs";

const BIN = path.join(import.meta.dirname, "../bin/dialect.mjs");
function repo(t, files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dialect-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); }
  return d;
}
const brief = (r) => r.found.map((f) => `${f.file}:${f.line} ${label(f.set)}`).sort();
const one = (t, file, src) => brief(detect(repo(t, { [file]: src }))).map((s) => s.slice(file.length + 1));

test("parse lê os formatos de versão", () => {
  for (const [raw, want] of [["22", "22"], ["v20.11.1", "20"], ["20.x", "20"], ["^22.14.0", "22"], ["~18.2", "18"], [">=20", "20 ou mais"], [">=18 <21", "18 a 20"], ["18 || 20", "18, 20"], [">= 20", "20 ou mais"], ["lts/jod", "22"], ["18 - 20", "18 a 20"], ["<23.0.0", "até 22"], [">22", "23 ou mais"], [">22.1", "22 ou mais"], ["^20.19.0 || >=22.12.0", null]])
    want ? assert.equal(label(parse(raw)), want, raw) : assert.ok(!parse(raw).includes(21) && parse(raw).includes(20) && parse(raw).includes(24), raw);
  for (const raw of ["lts/*", "latest", "*", "current"]) assert.equal(parse(raw), "float", raw);
  for (const raw of ["", "abc", "${X}", "workspace:*"]) assert.equal(parse(raw), null, raw);
});

test("faixa compatível não é outro dialeto", () => {
  assert.deepEqual(dialects([parse(">=20"), parse("22")]), [22]);
  assert.deepEqual(dialects([parse(">=22"), parse("20")]).length, 2);
  assert.deepEqual(dialects([parse(">=18"), parse("<21")]).length, 1);
  assert.deepEqual(dialects([]), []);
});

test("arquivos de gerenciador", (t) => {
  assert.deepEqual(one(t, ".nvmrc", "# versão\nv22.1.0\n"), ["2 22"]);
  assert.deepEqual(one(t, ".nvmrc", "lts/iron"), ["1 20"]);
  assert.deepEqual(one(t, ".tool-versions", "ruby 3.3\nnodejs 20.1.0\n"), ["2 20"]);
  assert.deepEqual(one(t, "mise.toml", '[tools]\nnode = "24"\n'), ["2 24"]);
  assert.deepEqual(one(t, "netlify.toml", '[build.environment]\n  NODE_VERSION = "18"\n'), ["2 18"]);
});

test("package.json aponta a linha certa", (t) => {
  const s = JSON.stringify({ scripts: { node: "node ." }, engines: { npm: ">=10", node: ">=20" }, volta: { node: "22.1.0" }, devDependencies: { "@types/node": "^18.0.0" } }, null, 2);
  assert.deepEqual(one(t, "package.json", s).map((x) => x.replace(/^\d+ /, "")).sort(), ["18", "20 ou mais", "22"]);
  const L = s.split("\n");
  for (const f of detect(repo(t, { "package.json": s })).found) assert.ok(L[f.line - 1].includes(f.raw), `linha ${f.line}`);
});

test("Dockerfile: variável, plataforma, etapa e imagem parecida", (t) => {
  assert.deepEqual(one(t, "Dockerfile", "ARG NODE_VERSION=22.5.1\nFROM --platform=linux/amd64 node:${NODE_VERSION}-slim AS base\nFROM base\n"), ["2 22"]);
  assert.deepEqual(one(t, "api.Dockerfile", "FROM registry.x.com/library/node:20-alpine\n"), ["1 20"]);
  assert.deepEqual(one(t, "Dockerfile", "FROM prom/node-exporter:v1.8\nFROM ruby:3.3\nFROM node:lts-alpine\n"), []);
  assert.deepEqual(one(t, "Dockerfile.dev", "FROM node:jod-slim\n"), ["1 22"]);
});

test("CI: solto, lista, matriz, env e comentário", (t) => {
  const f = ".github/workflows/ci.yml";
  assert.deepEqual(one(t, f, "        with:\n          node-version: '20.x' # antes era 18\n"), ["2 20"]);
  assert.deepEqual(one(t, f, "  matrix:\n    node: [18, 20]\n  steps:\n    node-version: ${{ matrix.node }}\n"), ["2 18, 20"]);
  assert.deepEqual(one(t, f, "  matrix:\n    node-version:\n      - 20\n      - 22\n    os: [a]\n  steps:\n    - with:\n        node-version: ${{ matrix.node-version }}\n"), ["2 20, 22"]);
  assert.deepEqual(one(t, f, "env:\n  NODE_VERSION: 24\njobs:\n  node-version: ${{ env.NODE_VERSION }}\n"), ["2 24"]);
  assert.deepEqual(one(t, f, "  # node-version: 16\n  node-version-file: .nvmrc\n"), []);
  assert.deepEqual(one(t, ".gitlab-ci.yml", "image: node:20-bookworm\n"), ["1 20"]);
  assert.deepEqual(one(t, "docker-compose.yml", "services:\n  app:\n    image: node:22\n"), ["3 22"]);
});

test("texto: o que é versão e o que não é", (t) => {
  const md = (s) => one(t, "README.md", s);
  assert.deepEqual(md("Precisa de Node.js 22 e npm."), ["1 22"]);
  assert.deepEqual(md("Requires **Node.js** v20 or later."), ["1 20 ou mais"]);
  assert.deepEqual(md("Node 18+ funciona"), ["1 18 ou mais"]);
  assert.deepEqual(md("Node.js >= 20.11"), ["1 20 ou mais"]);
  assert.deepEqual(md("Node 3 de 5 no cluster; node 100% livre; nodes 22"), []);
  assert.deepEqual(md('Frases como "Node 18" ou `node 20` não contam. Use Node 22.'), ["1 22"]);
  assert.deepEqual(md("A imagem partiu de `node:22.5.1-slim`."), []);
  assert.deepEqual(md("```\nFROM node:18\n```\nUse Node 22."), ["4 22"]);
  assert.deepEqual(md("````md\n```\nx\n```\nNode 18\n````\nNode 22"), ["7 22"]);
});

test("exemplos, histórico e versão móvel não contam, mas aparecem", (t) => {
  const r = detect(repo(t, { "examples/a/.nvmrc": "16", "CHANGELOG.md": "Node 14 saiu", ".nvmrc": "lts/*", "README.md": "```\nFROM node:18\n```" }));
  assert.equal(r.found.length, 0);
  assert.equal(r.ignored.length, 4);
  assert.ok(r.agrees);
});

test("arquivo quebrado não derruba a leitura", (t) => {
  const r = detect(repo(t, { "package.json": "{ quebrado", ".nvmrc": "22" }));
  assert.deepEqual(brief(r), [".nvmrc:1 22"]);
  assert.equal(r.ignored[0].why, "arquivo que não consegui ler");
});

test("comando: códigos de saída e JSON", (t) => {
  const run = (d, ...a) => spawnSync(process.execPath, [BIN, d, ...a], { encoding: "utf8", env: { ...process.env, CI: "", NO_COLOR: "1" } });
  const ok = repo(t, { ".nvmrc": "8" }), bad = repo(t, { ".nvmrc": "22", Dockerfile: "FROM node:20" });
  const a = run(ok); assert.equal(a.status, 0, "máquina diferente não reprova"); assert.match(a.stdout, /esta máquina usa outra versão/);
  assert.equal(run(bad).status, 1);
  assert.equal(run("/nao/existe").status, 2);
  assert.equal(run(ok, "--xyz").status, 2);
  const j = JSON.parse(run(bad, "--json", "--sem-maquina").stdout);
  assert.deepEqual(j.dialects, [20, 22]); assert.equal(j.agrees, false);
  assert.match(run(repo(t, { "a.txt": "" }), "--sem-maquina").stdout, /não diz qual Node usar/);
});
