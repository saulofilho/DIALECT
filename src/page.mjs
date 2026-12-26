// Junta planta, página, letras e dados num HTML só, que abre sem servidor.
import fs from "node:fs";
import { buildCity } from "./city.mjs";

const at = (p) => new URL(p, import.meta.url);
const text = (p) => fs.readFileSync(at(p), "utf8");
const font = (p) => `data:font/woff;base64,${fs.readFileSync(at(p)).toString("base64")}`;
const inline = (p) => text(p).replace(/^import .*;\n/gm, "").replace(/^export /gm, "");
const html = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const MARK = '<meta name="generator" content="dialect">';

export function makePage(root, opts) {
  const city = buildCity(root, opts);
  const parts = {
    __TITLE__: html(`DIALECT: ${city.NAME}`),
    __PRECINCT__: font("../map/fonts/precinct.woff"),
    __MARQUEE__: font("../map/fonts/marquee.woff"),
    // "<" escapado: um nome de arquivo ou frase não consegue fechar o script
    __CITY__: JSON.stringify(city).replace(/</g, "\\u003c"),
    // cada arquivo em seu bloco não serve (precisam se ver), então só cuidado com nomes repetidos no topo
    __SCRIPT__: ["./versions.mjs", "../map/map.mjs", "../map/app.mjs"].map(inline).join("\n"),
  };
  return { city, page: text("../map/page.html").replace(/__(TITLE|PRECINCT|MARQUEE|CITY|SCRIPT)__/g, (k) => parts[k]) };
}
