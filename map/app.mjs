// The map page: moves, clicks and shows cards. The plan comes from map.mjs.
import { label } from "../src/versions.mjs";
import { makeCity } from "./map.mjs";

const DATA=JSON.parse(document.getElementById('city').textContent),M=makeCity(DATA);
const $=s=>document.querySelector(s),{T,GW,GH,ME,homes,homeOf,F,SAYS,ver,says,THEMES}=M;
const view=$('#view'),cx=view.getContext('2d'),W=[document.createElement('canvas'),document.createElement('canvas')];
const L={roads:true,houses:true,tests:true,borders:true,names:true};
let theme='Atlas',C=THEMES.Atlas,z=innerWidth<760?1:2,px=0,py=0,sel=null,fr=0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),nf=n=>n.toLocaleString('en-US');
const row=(a,b)=>`<div class="r"><span>${a}</span><i></i><b>${esc(b)}</b></div>`;
const first=Object.fromEntries(Object.entries(ver)),START=[...M.picked()];
const short=k=>{const s=label(ver[k]);return s.replace(' or later','+')};
if(DATA.TOTAL>F.length){$('#note').hidden=false;$('#note').textContent=`Showing the largest ${nf(F.length)} of ${nf(DATA.TOTAL)} files.`}
const base=p=>p.split('/').pop(),OLD=Object.values(SAYS).filter(a=>a.some(s=>s.needs)).length;
function bake(){M.render(W[0],C,L,0);M.render(W[1],C,L,1);
  const m=$('#mini');m.width=GW;m.height=GH;mini();
  const st=document.documentElement.style;for(const k of ['ui','fg','dim','wall','sea'])st.setProperty('--'+k,C[k]);
  const by={},repo=Object.keys(ver).filter(k=>k!==ME);for(const k in ver)(by[M.spoken(k)]??=[]).push(k);
  const n=M.picked().length,own=new Set(repo.map(M.spoken)).size;
  $('#sum').textContent=!repo.length?`${M.NAME} does not say which Node to use.`:n===1?`${M.NAME} speaks one language.`:own===1?`${M.NAME} speaks one language, but this machine uses another.`:`${M.NAME} speaks ${n} dialects of Node.`;
  if(OLD)$('#sum').textContent+=OLD>1?` ${OLD} guides accept an older Node than their package does.`:' One guide accepts an older Node than its package does.';
  $('#tally').innerHTML=Object.keys(by).sort((p,q)=>p-q).map(v=>row(`Node ${v}`,`${by[v].length} ${by[v].length>1?'places':'place'}`)).join('')+row('Files',nf(DATA.TOTAL));
  const u=$('#uni');u.hidden=!repo.length||START.length<2;u.textContent=n===1?'Back to today':'Speak one language';
  $('#layers').innerHTML=Object.keys(L).map(k=>`<button data-k="${k}" role="checkbox" aria-checked="${L[k]}">[${L[k]?'x':' '}] ${k}</button>`).join('');
  $('#themes').innerHTML=Object.keys(THEMES).map(k=>`<button data-k="${k}" aria-pressed="${k===theme}">[ ${k} ]</button>`).join('');
  draw()}
function mini(){const m=$('#mini'),x=m.getContext('2d');x.imageSmoothingEnabled=false;x.fillStyle=C.sea;x.fillRect(0,0,GW,GH);
  const bv=M.blocks.map(b=>says(b.files[0]));for(let i=0;i<M.cell.length;i++){const b=M.cell[i];if(b<0)continue;x.fillStyle=M.road[i]===2?C.road2:theme==='Stamp'?C.t[bv[b]]:C.g[bv[b]];x.fillRect(i%GW,i/GW|0,1,1)}
  for(const h of homes)if(h.f.path in SAYS){x.fillStyle=C.wall;x.fillRect(h.x,h.y+1,3,3)}
  x.strokeStyle=C.fg;x.lineWidth=2;const [w,h]=dim();x.strokeRect(px/T,py/T,w/z/T,h/z/T)}
const dim=()=>[view.clientWidth,view.clientHeight];
const clamp=()=>{const [w,h]=dim(),sl=innerWidth>760?360/z:0,a=GW*T-w/z,b=GH*T-h/z;px=Math.round(a<-sl?(a-sl)/2:Math.max(-sl,Math.min(a,px)));py=Math.round(b<0?b/2:Math.max(0,Math.min(b,py)))};
function plate(s,X,Y,bg,fg,font,h){cx.font=`${h}px ${font}`;const w=Math.ceil(cx.measureText(s).width);X=Math.round(X-w/2);Y=Math.round(Y);cx.fillStyle=bg;cx.fillRect(X-6,Y-3,w+12,h+6);cx.fillStyle=fg;cx.fillText(s,X,Y+h*.8)}
const clip=s=>s.length>20?s.slice(0,18)+'..':s;
// MARQUEE has only unaccented capitals; repeated names carry their parent folder
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/^_+|_+$/g,'').replace(/[^ -_]/g,'?');
{const c={};M.districts.forEach(D=>{const b=base(D.name);c[b]=(c[b]||0)+1});M.districts.forEach(D=>D.tag=clip(D.name==='.'?'ROOT':plain(c[base(D.name)]>1?D.name.split('/').slice(-2).join('/'):base(D.name))))}
const byName=[...M.districts].sort((p,q)=>q.files.length-p.files.length);
function draw(){const [w,h]=dim(),d=devicePixelRatio||1;if(view.width!==Math.round(w*d)||view.height!==Math.round(h*d)){view.width=Math.round(w*d);view.height=Math.round(h*d)}
  clamp();cx.setTransform(d,0,0,d,0,0);cx.imageSmoothingEnabled=false;cx.fillStyle=C.sea;cx.fillRect(0,0,w,h);cx.drawImage(W[fr],-px*z,-py*z,GW*T*z,GH*T*z);
  const S=(x,y)=>[(x*T-px)*z,(y*T-py)*z];
  if(sel){const c=q=>S(q.x+q.w/2,q.y+q.h/2),[ax,ay]=c(sel);for(const [set,col] of [[sel.f.imp,C.wall],[sel.f.by,C.fg]])for(const j of set){const q=homeOf[F[j].path];if(!q)continue;const [bx,by]=c(q),n=Math.hypot(bx-ax,by-ay)/(5*z);cx.fillStyle=col;for(let i=0;i<n;i++)cx.fillRect(Math.round((ax+(bx-ax)*i/n)/z)*z,Math.round((ay+(by-ay)*i/n)/z)*z,2*z,2*z)}
    const [X,Y]=S(sel.x,sel.y);cx.strokeStyle=C.wall;cx.lineWidth=2*z;if(sel.lake===undefined)cx.strokeRect(X-2*z,Y-2*z,sel.w*T*z+4*z,sel.h*T*z+4*z)}
  if(L.names){const boxes=[];for(const D of byName){const [X,Y]=S(D.x,D.y-(GW<130?5:0)),bw=D.tag.length*(z>1?16:8)+12,bh=z>1?38:22;if(boxes.some(([p,q,r,t])=>Math.abs(p-X)<(r+bw)/2&&Math.abs(q-Y)<(t+bh)/2))continue;boxes.push([X,Y,bw,bh]);if(D.files.length>1||z>1&&!(D.files[0].path in SAYS))plate(D.tag,X,Y-16,C.fg,C.ui,'MARQUEE',z>1?32:16)}
    for(const q of homes){if(q.f.path in SAYS){const [X,Y]=S(q.x+1.5,q.y);plate(short(q.f.path),X,Y-(z>1?38:26)-(z*5),C.wall,'#fff','MARQUEE',z>1?32:16);if(z>1){const t=clip(base(q.f.path)),[,Y2]=S(0,q.y+5),under=homes.some(o=>o.f.path in SAYS&&o!==q&&Math.abs(o.x-q.x)<4&&o.y>q.y&&o.y-q.y<10);under?plate(t,X+12*z+t.length*4+10,Y2-24,C.ui,C.fg,'PRECINCT',16):plate(t,X,Y2+5,C.ui,C.fg,'PRECINCT',16)}}
      else if(q.lake!==undefined&&z>1){const [X,Y]=S(q.x,q.y);plate(clip(base(q.f.path)),X,Y-8,C.ui,C.fg,'PRECINCT',16)}}}
  mini()}
function open(q){sel=q;const w=$('#win');if(!q){w.hidden=true;draw();return}
  const f=q.f,own=f.path in SAYS,who=M.speaker(f),lock=M.isLock(f.path),test=M.isTest(f.path),v=says(f),all=own?SAYS[f.path]:[],now=who===null?'':'NODE '+label(ver[who]).toUpperCase();
  $('#wb').innerHTML=`<canvas width="24" height="40"></canvas><h2>${own?now:lock?'LOCKFILE':test?'TEST':now||'NO VERSION'}</h2><p style="overflow-wrap:anywhere">${esc(f.path)}${own&&all[0].line?':'+all[0].line:''}</p>`+
   (own?`<p class="q">${esc(ver[f.path]===first[f.path]?all[0].text:'Changed here on the map. The file says '+label(first[f.path])+'.')}</p>`:'')+`<div style="clear:both"></div>`+
   all.filter(s=>s.needs).map(s=>row('Too low: needs',s.needs)).join('')+all.slice(1,5).map(s=>row('Also says '+label(s.set),'line '+s.line)).join('')+
   (f.i>=0?row('Lines',f.lines?nf(f.lines):'binary')+row('Imports',f.imp.length)+row('Imported by',f.by.length):'')+(own?'':row('Inherits from',who??'no one'))+
   `<div class="row">${own&&START.length>1?START.map(n=>`<button data-v="${n}" aria-pressed="${n===M.spoken(f.path)}">[ speak ${n} ]</button>`).join(''):''}<button data-x>[ close ]</button></div>`;
  const x=$('#wb canvas').getContext('2d'),tall=v===20||v===18;if(test&&!own){x.setTransform(3,0,0,3,0,12);M.tree(x,0,0,C,f.i%2)}else if(lock)for(let i=0;i<15;i++)M.sea(x,i%3*8,(i/3|0)*8,i%2,C,0,1);else M.building(x,0,tall?0:8,24,tall?40:32,v,C);
  w.hidden=false;draw()}
$('#wb').onclick=e=>{const b=e.target.closest('button');if(!b)return;if('x' in b.dataset)return open(null);M.teach(sel.f.path,first[sel.f.path].includes(+b.dataset.v)?first[sel.f.path]:[+b.dataset.v]);bake();open(sel)};
$('#uni').onclick=()=>{const one=M.picked().length===1,n={};for(const k in first)if(k!==ME)for(const v of START)if(first[k].includes(v))n[v]=(n[v]||0)+1;
  const top=START.reduce((p,q)=>(n[q]||0)>(n[p]||0)?q:p);for(const k in ver)M.teach(k,one||first[k].includes(top)?first[k]:[top]);bake();if(sel)open(sel)};
$('#layers').onclick=e=>{const k=e.target.dataset.k;if(k){L[k]=!L[k];bake();$(`#layers [data-k=${k}]`).focus()}};
$('#themes').onclick=e=>{const k=e.target.dataset.k;if(k){theme=k;C=THEMES[k];bake();if(sel)open(sel);$(`#themes [data-k=${k}]`).focus()}};
function zoom(n,mx,my){const [w,h]=dim();mx??=w/2;my??=h/2;n=Math.max(1,Math.min(5,n));const wx=px+mx/z,wy=py+my/z;z=n;px=wx-mx/z;py=wy-my/z;draw()}
$('#in').onclick=()=>zoom(z+1);$('#out').onclick=()=>zoom(z-1);
let dr=null;view.onpointerdown=e=>{dr={x:e.clientX,y:e.clientY,px,py,m:0};view.setPointerCapture(e.pointerId)};
view.onpointermove=e=>{if(!dr)return;const a=e.clientX-dr.x,b=e.clientY-dr.y;if(Math.abs(a)+Math.abs(b)>5)dr.m=1;if(dr.m){px=dr.px-a/z;py=dr.py-b/z;draw()}};
view.onpointerup=e=>{if(dr&&!dr.m){const r=view.getBoundingClientRect(),i=Math.floor((px+(e.clientX-r.left)/z)/T),j=Math.floor((py+(e.clientY-r.top)/z)/T),o=i>=0&&j>=0&&i<GW&&j<GH?M.occ[j*GW+i]:-1;open(o>=0?homes[o]:null)}dr=null};
view.onpointercancel=()=>dr=null;
view.ondblclick=e=>{const r=view.getBoundingClientRect();zoom(z+1,e.clientX-r.left,e.clientY-r.top)};
view.onkeydown=e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k){px+=k[0]*64/z;py+=k[1]*64/z;draw()}else if(e.key==='+'||e.key==='=')zoom(z+1);else if(e.key==='-')zoom(z-1);else return;e.preventDefault()};
addEventListener('keydown',e=>{if(e.key==='Escape')open(null)});
$('#mini').onclick=e=>{const r=e.target.getBoundingClientRect(),[w,h]=dim();px=(e.clientX-r.left)/r.width*GW*T-w/z/2;py=(e.clientY-r.top)/r.height*GH*T-h/z/2;draw()};
await Promise.all([document.fonts.load('16px PRECINCT'),document.fonts.load('32px MARQUEE')]);
{// open where there is disagreement; without any, at a declaration
 const own=homes.filter(h=>h.f.path in SAYS&&h.f.path!==ME),c={};own.forEach(h=>{const v=M.spoken(h.f.path);c[v]=(c[v]||0)+1});
 const h=homeOf[DATA.AT]??own.sort((p,q)=>c[M.spoken(p.f.path)]-c[M.spoken(q.f.path)])[0]??homes[0],[w,ht]=dim();if(h){px=(h.x+2)*T-(innerWidth>760?w*.62:w/2)/z;py=(h.y+6)*T-ht/z/(DATA.AT&&innerWidth>760?3:2)}}
bake();if(homeOf[DATA.AT])open(homeOf[DATA.AT]);
const ro=new ResizeObserver(draw);ro.observe(view);
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)setInterval(()=>{if(!document.hidden&&!dr){fr^=1;draw()}},800);
