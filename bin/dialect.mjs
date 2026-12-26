#!/usr/bin/env node
import fs from "node:fs";
import { parseArgs, styleText } from "node:util";
import { detect, label } from "../src/detect.mjs";
import { makePage, MARK } from "../src/page.mjs";

const HELP = `dialect [pasta]

Mostra onde o repositório se contradiz sobre a versão do Node.

  --mapa          grava a cidade num arquivo HTML que abre sem servidor
  --saida ARQ     nome desse arquivo (padrão: dialect-<repositório>.html)
  --json          saída para outros programas
  --sem-maquina   não compara com o Node instalado aqui (padrão no CI)
  --ajuda         esta ajuda

Saída: 0 se o repositório concorda, 1 se discorda, 2 se algo deu errado.
A versão desta máquina aparece, mas sozinha não muda o código de saída.`;

let opt, pos;
try {
  ({ values: opt, positionals: pos } = parseArgs({ allowPositionals: true, options: { json: { type: "boolean" }, mapa: { type: "boolean" }, saida: { type: "string" }, "sem-maquina": { type: "boolean" }, ajuda: { type: "boolean", short: "h" }, help: { type: "boolean" } } }));
} catch (e) { console.error(e.message + "\n\n" + HELP); process.exit(2); }
if (opt.ajuda || opt.help) { console.log(HELP); process.exit(0); }
const root = pos[0] ?? ".";
if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) { console.error(`Não achei a pasta ${root}`); process.exit(2); }

const machine = !opt["sem-maquina"] && !process.env.CI;
if (opt.mapa || opt.saida !== undefined) {
  const { city, page } = makePage(root, { machine });
  if (!city.FILES.length) { console.error("Não há arquivos para desenhar."); process.exit(2); }
  const out = opt.saida || `dialect-${city.NAME}.html`;
  // não passa por cima de um arquivo que não seja um mapa daqui
  if (fs.existsSync(out) && !(fs.statSync(out).isFile() && fs.readFileSync(out, "utf8").includes(MARK))) { console.error(`${out} já existe e não é um mapa do dialect. Use --saida com outro nome.`); process.exit(2); }
  try { fs.writeFileSync(out, page); } catch (e) { console.error(`Não consegui gravar ${out}: ${e.message}`); process.exit(2); }
  console.log(`Mapa de ${city.NAME} em ${out} (${city.FILES.length} arquivos)`);
  process.exit(0);
}

const r = detect(root, { machine });
process.exitCode = r.agrees ? 0 : 1;
if (opt.json) console.log(JSON.stringify(r, null, 2));
else {
  const c = (f, s) => styleText(f, s), HUE = ["yellow", "red", "magenta", "cyan", "green"];
  const n = r.dialects.length, say = [];
  if (!r.found.some((f) => f.line)) say.push(`${r.name} não diz qual Node usar.`);
  else {
    say.push(n === 1 ? `${r.name} fala uma língua só: Node ${r.dialects[0]}` : `${r.name} fala ${c("bold", `${n} dialetos`)} de Node`, "");
    const groups = new Map();
    for (const f of r.found) { const k = label(f.set); groups.has(k) ? groups.get(k).push(f) : groups.set(k, [f]); }
    const w = Math.max(...[...groups.keys()].map((k) => k.length)) + 2;
    [...groups].sort((a, b) => b[1].length - a[1].length).forEach(([k, fs], i) => fs.forEach((f, j) =>
      say.push((j ? " ".repeat(w) : c(HUE[i % HUE.length], k.padEnd(w))) + f.file + (f.line ? c("dim", `:${f.line}`) : "") + c("dim", `  ${f.text}`))));
    if (!r.agrees) say.push("", c("red", "O repositório discorda de si mesmo."));
    else if (n > 1) say.push("", "O repositório concorda, mas esta máquina usa outra versão.");
  }
  if (r.ignored.length) {
    say.push("", c("dim", "Não contam:"));
    for (const f of r.ignored.slice(0, 6)) say.push(c("dim", `  ${f.file}:${f.line}  ${f.raw}  ${f.why}`));
    if (r.ignored.length > 6) say.push(c("dim", `  e mais ${r.ignored.length - 6}; use --json para ver todos`));
  }
  console.log(say.join("\n"));
}
