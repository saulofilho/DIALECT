// Puts plan, page, fonts and data into one HTML file that opens without a server.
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
    // "<" is escaped so that no file name or sentence can close the script
    __CITY__: JSON.stringify(city).replace(/</g, "\\u003c"),
    // the files share one scope, so top-level names must not repeat between them
    __SCRIPT__: ["./versions.mjs", "../map/map.mjs", "../map/app.mjs"].map(inline).join("\n"),
  };
  return { city, page: text("../map/page.html").replace(/__(TITLE|PRECINCT|MARQUEE|CITY|SCRIPT)__/g, (k) => parts[k]) };
}
