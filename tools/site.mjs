// Writes the project's site: docs/index.html, with the live map of one repository, and one map per case in docs/cases/.
// usage: node tools/site.mjs <repository> <folder with the repositories in cases.mjs>
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { makePage } from "../src/page.mjs";
import { CASES } from "./cases.mjs";

if (!process.argv[3]) { console.error("usage: node tools/site.mjs <repository> <folder with the cases>"); process.exit(2); }
const html = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const docs = (p) => new URL(`../docs/${p}`, import.meta.url);
fs.mkdirSync(docs("cases/"), { recursive: true });
const cases = CASES.map((c) => {
  const root = path.join(process.argv[3], c.dir), git = (...a) => execFileSync("git", ["-C", root, ...a]).toString().trim();
  const sha = git("rev-parse", "HEAD"), date = git("log", "-1", "--format=%cs"), at = `https://github.com/${c.repo}`;
  for (const [file, line, words] of c.quotes) {
    const real = fs.readFileSync(path.join(root, file), "utf8").split(/\r?\n/)[line - 1] ?? "";
    if (!real.includes(words)) throw new Error(`${c.name}: ${file}:${line} no longer says ${JSON.stringify(words)}`);
  }
  const quotes = c.quotes.map(([file, line, words]) => `<li><a href="${at}/blob/${sha}/${file}#L${line}">${html(file)}:${line}</a><br>${html(words.replace(/`/g, ""))}</li>`).join("");
  const fix = c.fix ? `<p class="fix"><b>Fix sent.</b> ${html(c.fix[0])} <a href="${c.fix[2]}">${html(c.fix[1])}</a></p>` : "";
  const made = makePage(root, { machine: false, at: c.quotes[0][0] }), slug = c.name.toLowerCase();
  const swap = (from, to) => { if (made.page.split(from).length !== 2) throw new Error(`expected one ${from}`); made.page = made.page.replace(from, () => to); };
  swap("<h1>DIALECT</h1>", `<p><a href="../#cases">&lt; All cases</a></p><h1>DIALECT</h1>`);
  swap('<p id="sum" aria-live="polite"></p>', `<p id="sum" aria-live="polite"></p><p style="margin-top:10px">${html(c.text)}</p>${fix.replace('class="fix"', 'style="margin-top:10px"')}<p style="margin-top:10px"><a href="${at}/tree/${sha}">${html(c.repo)}</a>, ${date}</p>`);
  fs.writeFileSync(docs(`cases/${slug}.html`), made.page);
  console.log(`docs/cases/${slug}.html: ${made.city.FILES.length} of ${made.city.TOTAL} files, ${Math.round(made.page.length / 1024)} KB`);
  return `<article><a class="shot" href="cases/${slug}.html"><img src="media/case-${slug}.png" width="960" height="540" loading="lazy" alt="Map of ${c.name}"></a>
    <div><h3>${html(c.title)}</h3><p>${html(c.text)}</p><ul>${quotes}</ul>${fix}<p><a href="cases/${slug}.html">Walk the map of ${c.name}</a>. ${made.city.TOTAL.toLocaleString("en-US")} files, ${date}.</p></div></article>`;
}).join("\n");
const URL_ = "https://saulofilho.github.io/DIALECT/", CODE = "https://github.com/saulofilho/DIALECT";
const ABOUT = "Shows where a repository disagrees with itself about the Node version, and draws it as a pixel city.";
let { city, page } = makePage(process.argv[2], { machine: true });

const HEAD = `<meta name="description" content="${ABOUT}">
<meta property="og:title" content="DIALECT"><meta property="og:description" content="${ABOUT}">
<meta property="og:type" content="website"><meta property="og:url" content="${URL_}">
<meta property="og:image" content="${URL_}media/map.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'%3E%3Cpath fill='%23f3c33f' d='M0 0h16v16H0z'/%3E%3Cpath fill='%23f08a6c' d='M0 0h7v16H0z'/%3E%3Cpath fill='%23d8232a' d='M7 0h3v16H7z'/%3E%3C/svg%3E">
<style>
#app{height:92vh;height:92dvh}
.notes{max-width:1240px;margin:auto;padding:64px 24px}.notes h2{font:48px/1 MARQUEE,monospace;margin-bottom:18px}
.notes p{max-width:66ch}.notes p+p,.notes pre+p{margin-top:14px}
section+section{border-top:2px solid var(--fg)}
.cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px}
.cols li{padding:10px 0;border-top:2px dotted var(--dim)}
pre{margin:14px 0 0;background:var(--fg);color:var(--ui);font:inherit;padding:16px;white-space:pre-wrap;overflow-wrap:anywhere}
.cases{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px 48px;margin-top:32px}
.cases article:first-child{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:24px 48px}
.cases img{display:block;width:100%;height:auto;image-rendering:pixelated;border:2px solid var(--fg)}
.cases a.shot:hover img{border-color:var(--wall)}.cases h3{font:32px/1 MARQUEE,monospace;margin:16px 0 10px;text-transform:uppercase}.cases article:first-child h3{margin-top:0}
.cases li{padding:8px 0;border-top:2px dotted var(--dim);overflow-wrap:anywhere}.cases ul{margin:14px 0}.cases .fix{border:2px solid var(--fg);padding:12px 14px;margin-bottom:14px}
.sheet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:28px 24px;margin-top:28px}
.sheet canvas{width:144px;height:144px;image-rendering:pixelated;display:block;margin-bottom:10px}
@media(max-width:760px){#app{height:auto}.notes{padding:44px 18px}.notes h2{font-size:32px}.cols,.cases,.cases article:first-child{grid-template-columns:minmax(0,1fr)}.sheet{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
</head>`;

const BELOW = `</main>
<section><div class="notes cols">
  <div><h2>ONE REPOSITORY, SEVERAL DIALECTS</h2>
    <p>The docs say Node 22, the deploy runs 20, your laptop has 26. DIALECT reads every file that names a Node version and shows where they disagree.</p>
    <p>The city above is a real repository, <a href="https://github.com/saulofilho/${city.NAME}">${city.NAME}</a>, with ${city.FILES.length} files. Drag to walk, click a tower to change its version, and watch the walls move.</p></div>
  <div><h2>RUN IT ON YOURS</h2>
    <pre>git clone ${CODE}
cd DIALECT
node bin/dialect.mjs ../your-repo
node bin/dialect.mjs ../your-repo --map</pre>
    <p>The first command answers in the terminal and exits with 1 on disagreement, so it works in CI. The second writes this map as one HTML file that opens offline. It needs Node 22 or later and has no dependencies.</p></div>
</div></section>
<section id="cases"><div class="notes"><h2>FIVE REAL CASES</h2>
  <p>DIALECT read a copy of each repository on 27 December 2026. Each case is a snapshot of that day, and the projects may have changed since.</p>
  <div class="cases">
${cases}
  </div></div></section>
<section><div class="notes"><h2>HOW TO READ THE CITY</h2>
  <p>Every drawing stands for something in the repository, apart from the grass and the waves.</p>
  <div class="sheet" id="sheet"></div></div></section>
<section><div class="notes cols">
  <div><h2>WHAT IT READS</h2><ul><li>.nvmrc, .node-version, .tool-versions, mise and Netlify files.</li><li>package.json: engines, devEngines, volta and @types/node.</li><li>Dockerfiles, compose files and CI, including matrices.</li><li>Phrases such as "Node.js 22" in Markdown.</li></ul></div>
  <div><h2>WHAT IT LETS PASS</h2><ul><li>Ranges that overlap: "&gt;=20" and "22" agree.</li><li>Code examples, quotations and history, such as changelogs and old posts. They are listed, not counted.</li><li>Files you name in .dialectignore, such as old test reports.</li><li>The Node on your own machine: shown as an island, never a failure.</li></ul></div>
</div></section>
<section><div class="notes"><p><a href="${CODE}">Code on GitHub</a>. <a href="moodboard/">Mood board</a>. Format inspired by <a href="https://lab.mektxt.com/cardosgraphy/">CarDOSgraphy</a>; no tile, font or code came from there. PRECINCT and MARQUEE fonts, SIL OFL 1.1.</p></div></section>`;

// runs inside the page, next to map/app.mjs, and redraws with the chosen theme
const SHEET = `
const LEGEND=[
 ['Domed tower','Declares Node 22.',x=>M.building(x,6,8,24,28,22,C),22],['Spired tower','Declares Node 20.',x=>M.building(x,6,1,24,35,20,C),20],['Block tower','Declares Node 26.',x=>M.building(x,6,9,24,27,26,C),26],
 ['House','One file. More lines, more floors.',x=>{M.building(x,2,24,8,8,22,C);M.building(x,14,8,14,24,22,C)},22],['Tree','A test file.',x=>{M.tree(x,4,6,C,0);M.tree(x,20,8,C,1);M.tree(x,10,24,C,1);M.tree(x,25,25,C,0)},22],
 ['Lake','A lockfile.',x=>{for(let i=0;i<9;i++)M.sea(x,6+i%3*8,6+(i/3|0)*8,i%2,C,0,1)},22],['Red wall','Two versions meet.',x=>{for(let j=0;j<5;j++)for(let i=0;i<3;i++)M.ground(x,20+i*8,j*8,20,C);x.fillStyle=C.wall;x.fillRect(18,0,3,36);for(let j=1;j<36;j+=8)x.fillRect(21,j,1,3)},22],
 ['Streets','Avenues separate folders; streets separate blocks.',x=>{for(let i=0;i<5;i++){M.street(x,i*8,6,2,C);M.street(x,i*8,22,1,C)}},22]];
$('#sheet').innerHTML=LEGEND.map(s=>\`<figure><canvas width="36" height="36" aria-hidden="true"></canvas><h3>\${s[0]}</h3><p>\${s[1]}</p></figure>\`).join('');
const legend=()=>document.querySelectorAll('#sheet canvas').forEach((c,n)=>{const x=c.getContext('2d');for(let j=0;j<5;j++)for(let i=0;i<5;i++)M.ground(x,i*8,j*8,LEGEND[n][3],C,(i*7+j*5)%9/9);LEGEND[n][2](x)});
legend();$('#themes').addEventListener('click',legend);
</script>
</body>`;

const put = (from, to) => { if (page.split(from).length !== 2) throw new Error(`expected one ${JSON.stringify(from)} in the page`); page = page.replace(from, () => to); };
put('<link rel="icon" href="data:,">\n', "");
put("</head>", HEAD);
put("</main>", BELOW);
put("</script>\n</body>", SHEET);
put(`<title>DIALECT: ${city.NAME}</title>`, "<title>DIALECT</title>");
fs.writeFileSync(new URL("../docs/index.html", import.meta.url), page);
console.log(`docs/index.html: map of ${city.NAME}, ${city.FILES.length} files, ${Math.round(page.length / 1024)} KB`);
