import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { makeCity } from "../map/map.mjs";
import { makePage } from "../src/page.mjs";

const BIN = path.join(import.meta.dirname, "../bin/dialect.mjs");
const say = (n, kind = "prose") => [{ set: [].concat(n), line: 1, text: "", kind }];
const city = (files, SAYS = {}) => makeCity({ NAME: "x", SHA: "", FILES: files.map((f) => [].concat(f)).map(([p, n = 10]) => [p, n, []]), SAYS });
const of = (c, p) => { const f = c.F.find((x) => x.path === p); return c.spoken(c.speaker(f)); };

test("every file gets a house, from the smallest repository to a large one", () => {
  for (const n of [1, 3, 40, 700, 3000]) {
    const files = Array.from({ length: n }, (_, i) => [`d${i % Math.ceil(n / 25)}/s${i % 3}/f${i}.js`, (i * 97) % 1200]);
    files.push(["package.json", 20], ["yarn.lock", 900]);
    const c = city(files, { "package.json": say(22, "engines"), "this machine": say(26, "machine") });
    assert.equal(c.lost, 0, `${n} files`);
    assert.equal(c.homes.length, n + 3, `${n} files`);
  }
});

test("files that declare nothing inherit from the nearest package", () => {
  const c = city(["package.json", "a/package.json", "a/src/x.js", "b/y.js", "README.md"], { "package.json": say(22, "engines"), "a/package.json": say(20, "engines"), "README.md": say(18) });
  assert.equal(of(c, "a/src/x.js"), 20);
  assert.equal(of(c, "b/y.js"), 22);
});

test("with no declaration at all, the map still exists", () => {
  const c = city(["a.js", "b/c.js"]);
  assert.equal(of(c, "a.js"), null);
  assert.equal(c.says(c.F[0]), 0);
});

test("a compatible range shares the land, with no wall", () => {
  const range = Array.from({ length: 41 }, (_, i) => i + 20);
  const c = city(["package.json", ".nvmrc"], { "package.json": say(range, "engines"), ".nvmrc": say(22, "manager") });
  assert.deepEqual(c.picked(), [22]);
  assert.equal(of(c, "package.json"), 22);
});

test("different versions never share a drawing", () => {
  const S = {}; [8, 14, 18, 20, 22, 24, 30].forEach((n) => (S[`d${n}/.nvmrc`] = say(n, "manager")));
  const c = city(Object.keys(S), S);
  assert.equal(new Set(c.F.map(c.says)).size, 7);
  assert.equal(c.styleOf(22), 22);
  for (const h of c.homes) assert.deepEqual([h.w, h.h], [3, 5], `full tower at ${h.f.path}`);
});

test("the page is a single file and withstands hostile names", (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dialect-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.writeFileSync(path.join(d, "README.md"), "Node.js 22 </script><script>alert(1)</script> $& __CITY__");
  fs.writeFileSync(path.join(d, "<img src=x>.js"), "import './nothing'");
  const { page } = makePage(d);
  assert.equal(page.match(/<script/g).length, 2);
  assert.doesNotMatch(page, /__(TITLE|PRECINCT|MARQUEE|SCRIPT)__|^import |^export /m);
  const json = JSON.parse(/type="application\/json">(.*?)<\/script>/s.exec(page)[1]);
  assert.equal(json.FILES.length, 2);
  // the embedded program must be valid JavaScript
  const js = /<script type="module">(.*?)<\/script>/s.exec(page)[1];
  assert.equal(spawnSync(process.execPath, ["--check", "--input-type=module"], { input: js, encoding: "utf8" }).stderr, "");
});

test("--map never erases a foreign file, but updates its own map", (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dialect-"));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.writeFileSync(path.join(d, ".nvmrc"), "22");
  const out = path.join(d, "m.html"), run = () => spawnSync(process.execPath, [BIN, d, "--out", out], { encoding: "utf8" });
  assert.equal(run().status, 0); assert.equal(run().status, 0);
  fs.writeFileSync(out, "mine"); assert.equal(run().status, 2); assert.equal(fs.readFileSync(out, "utf8"), "mine");
});
