// Writes docs/index.html, the project's page: the live map of one repository, then how to read and use it.
// usage: node tools/site.mjs <repository>
import fs from "node:fs";
import { makePage } from "../src/page.mjs";

if (!process.argv[2]) { console.error("usage: node tools/site.mjs <repository>"); process.exit(2); }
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
.sheet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:28px 24px;margin-top:28px}
.sheet canvas{width:144px;height:144px;image-rendering:pixelated;display:block;margin-bottom:10px}
@media(max-width:760px){#app{height:auto}.notes{padding:44px 18px}.notes h2{font-size:32px}.cols{grid-template-columns:minmax(0,1fr)}.sheet{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
<section><div class="notes"><h2>HOW TO READ THE CITY</h2>
  <p>Every drawing stands for something in the repository, apart from the grass and the waves.</p>
  <div class="sheet" id="sheet"></div></div></section>
<section><div class="notes cols">
  <div><h2>WHAT IT READS</h2><ul><li>.nvmrc, .node-version, .tool-versions, mise and Netlify files.</li><li>package.json: engines, devEngines, volta and @types/node.</li><li>Dockerfiles, compose files and CI, including matrices.</li><li>Phrases such as "Node.js 22" in Markdown.</li></ul></div>
  <div><h2>WHAT IT LETS PASS</h2><ul><li>Ranges that overlap: "&gt;=20" and "22" agree.</li><li>Code examples, changelogs and quotations. They are listed, not counted.</li><li>Files you name in .dialectignore, such as old test reports.</li><li>The Node on your own machine: shown as an island, never a failure.</li></ul></div>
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
