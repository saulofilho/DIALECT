// A repository as a city of 8 px tiles. Tiles and plan are our own.
import { dialects } from "../src/versions.mjs";

/** Takes the data from src/city.mjs and returns the plan, who says what, and the drawing. */
export function makeCity({NAME,SHA,FILES,SAYS}){
const W0=3326.5, T=8, RX=20, RY=18, ME='this machine';
// ---------- who says what ----------
// SAYS: path -> [{set, line, text, kind}]; the first one is the main one
const ver=Object.fromEntries(Object.entries(SAYS).map(([k,v])=>[k,v[0].set]));
const RANK=['manager','engines','env','image','types','ci','prose','badge'];
const dirOf=p=>p.split('/').slice(0,-1).join('/')||'.';
const near={},rank=k=>RANK.indexOf(SAYS[k][0].kind);let boss=null;
for(const k in SAYS){if(k===ME)continue;if(boss===null||rank(k)<rank(boss))boss=k;
  if(rank(k)<5){const d=dirOf(k);if(!near[d]||rank(k)<rank(near[d]))near[d]=k}}
// files that declare nothing inherit the nearest declaration, walking up the folders
const heir={};function inherit(d){if(d in heir)return heir[d];return heir[d]=near[d]??(d==='.'?boss:inherit(dirOf(d)))}
let picked=[];const refresh=()=>{picked=dialects(Object.values(ver))};refresh();
// each version has an architecture; the ones without take the next free one
const KINDS=[22,20,26,24,18,16,14],style=new Map();
function styleOf(n){if(n===null)return 0;if(!style.has(n)){const t=new Set(style.values());style.set(n,KINDS.includes(n)&&!t.has(n)?n:KINDS.find(k=>!t.has(k)&&!picked.includes(k))??KINDS.find(k=>!t.has(k))??KINDS[n%7])}return style.get(n)}
for(const n of [...picked].sort((a,b)=>KINDS.includes(b)-KINDS.includes(a)))styleOf(n);
const spoken=k=>k===null?null:picked.find(n=>ver[k].includes(n))??null;
const isLock=p=>/(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock)$/.test(p);
const isTest=p=>/__tests__|\.(test|spec)\.|_test\.\w+$|(^|\/)test_\w+\.py$|(^|\/)tests\//.test(p);
const F=FILES.map(([path,lines,imp],i)=>({i,path,lines,imp,by:[],dir:dirOf(path)}));
F.forEach(f=>f.imp.forEach(j=>F[j].by.push(f.i)));
const speaker=f=>f.path in ver?f.path:inherit(f.dir);
const says=f=>styleOf(spoken(speaker(f)));

const rnd=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const ns=(x,y)=>{const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return (rnd(a,b)*(1-u)+rnd(a+1,b)*u)*(1-v)+(rnd(a,b+1)*(1-u)+rnd(a+1,b+1)*u)*v};
const size=f=>f.path in SAYS?[3,5]:isLock(f.path)?[0,0]:isTest(f.path)?[1,1]:f.lines>700?[2,3]:f.lines>150?[2,2]:[1,1];
const area=f=>f.path in SAYS?46:isLock(f.path)?64:isTest(f.path)?4.5:(size(f)[0]+1)*(size(f)[1]+1);

function split(r,items,put){ // splits a rectangle by weight
  if(items.length===1)return put(items[0],r);
  const tot=items.reduce((a,b)=>a+b.w,0);let k=1,s=items[0].w;while(k<items.length-1&&s+items[k].w/2<tot/2)s+=items[k++].w;
  const [x,y,w,h]=r,q=s/tot;
  if(w>=h*1.05){split([x,y,w*q,h],items.slice(0,k),put);split([x+w*q,y,w*(1-q),h],items.slice(k),put)}
  else{split([x,y,w,h*q],items.slice(0,k),put);split([x,y+h*q,w,h*(1-q)],items.slice(k),put)}
}
const districts=[],blocks=[];
{const by={};F.forEach(f=>(by[f.dir]??=[]).push(f));
 const order=['.github/workflows','.','docs','public','scripts','bin','server','src','src/cli','src/types','src/test','src/assets/images','src/lib','src/components','src/components/__tests__'];
 for(const d of [...order.filter(o=>by[o]),...Object.keys(by).filter(k=>!order.includes(k)).sort()]){const D={name:d,files:by[d],id:districts.length,blocks:[]};districts.push(D);
  let cur=null;for(const f of [...by[d]].sort((a,b)=>(b.path in SAYS)-(a.path in SAYS)||isLock(b.path)-isLock(a.path)||a.path.localeCompare(b.path))){
   const own=f.path in SAYS||isLock(f.path);if(own||!cur||cur.own||cur.w>58){cur={id:blocks.length,d:D.id,files:[],w:0,own};blocks.push(cur);D.blocks.push(cur)}
   cur.files.push(f);cur.w+=area(f)}
  D.blocks.forEach(b=>b.w=Math.max(b.w,20));D.w=D.blocks.reduce((a,b)=>a+b.w,0)}}
// the land grows with the repository (W0 is the weight of secscan, the reference plan)
const S=Math.max(.28,Math.sqrt(districts.reduce((a,D)=>a+D.w,0)/W0)),RW=Math.round(116*S),RH=Math.round(82*S),GW=RW+56,GH=RH+36,IX=RW+41,IY=Math.round(RY+RH*.317);
const ras=new Int16Array(RW*RH).fill(-1);
split([0,0,RW,RH],districts,(D,r)=>split(r,D.blocks,(b,[x,y,w,h])=>{for(let j=Math.round(y);j<Math.round(y+h);j++)for(let i=Math.round(x);i<Math.round(x+w);i++)if(i<RW&&j<RH)ras[j*RW+i]=b.id}));
const cell=new Int16Array(GW*GH).fill(-1), ISLE=blocks.length;
const hasMe=ME in SAYS;if(hasMe)blocks.push({id:ISLE,d:-1,files:[{i:-1,path:ME,lines:0,imp:[],by:[],dir:'.'}],own:true});
const at=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:cell[y*GW+x];
for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){
  const a=ns(x/11,y/11)-.5,b=ns(x/11+50,y/11+9)-.5,c=ns(x/4+7,y/4)-.5,e=ns(x/4,y/4+30)-.5;
  const u=Math.floor(x-RX+a*11+c*2.4),v=Math.floor(y-RY+b*11+e*2.4);
  if(u>=0&&v>=0&&u<RW&&v<RH)cell[y*GW+x]=ras[v*RW+u];
  const dx=(x-IX)/9.5,dy=(y-IY)/8;if(hasMe&&dx*dx+dy*dy+c*.7<1)cell[y*GW+x]=ISLE;
}
// streets: where the block changes; avenues: where the district changes
const road=new Uint8Array(GW*GH);
for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const b=at(x,y);if(b<0)continue;for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1]]){const n=at(x+i,y+j);if(n<0||n===b)continue;
  if(blocks[n].d!==blocks[b].d)road[y*GW+x]=2;else if(i+j>0&&!road[y*GW+x])road[y*GW+x]=1}}
// houses
const occ=new Int16Array(GW*GH).fill(-1), homes=[];const used=new Uint8Array(GW*GH);let lost=0;
const cellsOf=blocks.map(()=>[]);for(let i=0;i<cell.length;i++)if(cell[i]>=0&&!road[i])cellsOf[cell[i]].push(i);
function put(f,b,w,h,gap){for(const i of cellsOf[b]){const x=i%GW,y=i/GW|0;let ok=1;
  for(let q=0;q<h&&ok;q++)for(let p=0;p<w&&ok;p++){const k=(y+q)*GW+x+p;if(at(x+p,y+q)!==b||road[k]||used[k]>(gap?0:1))ok=0}
  if(!ok)continue;const H={f,x,y,w,h,n:homes.length};homes.push(H);
  for(let q=-1;q<=h;q++)for(let p=-1;p<=w;p++){const k=(y+q)*GW+x+p,inn=q>=0&&p>=0&&q<h&&p<w;if(at(x+p,y+q)<0)continue;used[k]=inn?2:Math.max(used[k],1);if(inn)occ[k]=H.n}
  return H}}
// a tower never shrinks: with no full lot, it stands mid-block, over the street
function force(f,b){const i=cellsOf[b][0];if(i===undefined)return;const H={f,x:Math.min(i%GW,GW-3),y:Math.min(i/GW|0,GH-5),w:3,h:5};homes.push(H);
  for(let q=0;q<5;q++)for(let p=0;p<3;p++)used[(H.y+q)*GW+H.x+p]=2;return H}
const mid=(b,w,h)=>{const c=cellsOf[b],mx=c.reduce((a,i)=>a+i%GW,0)/c.length-w/2,my=c.reduce((a,i)=>a+(i/GW|0),0)/c.length-h/2;c.sort((p,q)=>Math.hypot(p%GW-mx,(p/GW|0)-my)-Math.hypot(q%GW-mx,(q/GW|0)-my))};
for(const b of blocks)for(const f of [...b.files].sort((p,q)=>area(q)-area(p))){
  if(isLock(f.path)){const H={f,lake:b.id,n:homes.length};homes.push(H);cellsOf[b.id].forEach(i=>occ[i]=H.n);const c=cellsOf[b.id];H.x=Math.round(c.reduce((a,i)=>a+i%GW,0)/c.length);H.y=Math.round(c.reduce((a,i)=>a+(i/GW|0),0)/c.length);H.w=H.h=1;continue}
  const [w,h]=size(f);if(b.own||S<.6)mid(b.id,w,h); // small towns gather at the centre of the block
  let ok=put(f,b.id,w,h,1)||put(f,b.id,w,h,0)||(f.path in SAYS&&force(f,b.id))||put(f,b.id,1,1,1)||put(f,b.id,1,1,0);
  if(!ok&&b.d>=0)for(const o of districts[b.d].blocks)if(!o.own&&(ok=put(f,o.id,1,1,0)))break;
  if(!ok)lost++}
homes.sort((a,b)=>a.y+a.h-b.y-b.h);homes.forEach((h,n)=>{h.n=n});occ.fill(-1);
homes.forEach(h=>{if(h.lake!==undefined)cellsOf[h.lake].forEach(i=>occ[i]=h.n);else for(let q=0;q<h.h;q++)for(let p=0;p<h.w;p++)occ[(h.y+q)*GW+h.x+p]=h.n});
const homeOf={};homes.forEach(h=>homeOf[h.f.path]=h);
districts.forEach(D=>{let x=0,y=0,n=0;D.blocks.forEach(b=>cellsOf[b.id].forEach(i=>{x+=i%GW;y+=i/GW|0;n++}));D.x=x/n;D.y=y/n});

const THEMES={
 Atlas:{sea:'#0f5a66',lake:'#2f8f98',wave:'#5fa9ae',g:{22:'#f6d673',20:'#f3a78c',26:'#c6b6ea',24:'#bfe0c0',18:'#a9d3ee',16:'#e3b98c',14:'#d3cdbf',0:'#e9e2cf'},t:{22:'#e0b545',20:'#dc7f62',26:'#9c86cf',24:'#7fb98b',18:'#6da6cf',16:'#bd8753',14:'#a39b88',0:'#cfc5aa'},road:'#8b5b2c',road2:'#5a3216',wall:'#d8232a',ink:'#122226',lit:'#fbf7ea',shade:'#cfd8cc',roof:{22:'#0f7a70',20:'#8a2440',26:'#4b3a96',24:'#c0392b',18:'#1f4e8c',16:'#6b3f1d',14:'#5b5a55',0:'#8a8371'},tree:'#2f7d3e',tree2:'#1c5230',ui:'#fbf7ea',fg:'#122226',dim:'#6b7a78'},
 Night:{sea:'#070b1a',lake:'#12264e',wave:'#1e3560',g:{22:'#1c2c50',20:'#451f3a',26:'#30245c',24:'#173f3a',18:'#123a5c',16:'#47311f',14:'#2b2d36',0:'#1a2030'},t:{22:'#2c4274',20:'#65305a',26:'#4a3a86',24:'#2b6a5d',18:'#22608f',16:'#735030',14:'#464a58',0:'#2c3448'},road:'#6f7fae',road2:'#aeb8d8',wall:'#ff4d4d',ink:'#04060f',lit:'#8d9cc8',shade:'#55639a',roof:{22:'#ffd35c',20:'#ff8f6b',26:'#a9f0e4',24:'#ff9ecb',18:'#7cc7ff',16:'#e8a45a',14:'#b9bdc9',0:'#7d88a8'},tree:'#2f8f7a',tree2:'#17564e',ui:'#0c1228',fg:'#e8edff',dim:'#8b98c4'},
 Stamp:{sea:'#d5ddf4',lake:'#d5ddf4',wave:'#8d9bd2',g:{22:'#ffffff',20:'#ffffff',26:'#ffffff',24:'#ffffff',18:'#ffffff',16:'#ffffff',14:'#ffffff',0:'#ffffff'},t:{22:'#c3cce8',20:'#5a6fc0',26:'#5a6fc0',24:'#7f90d0',18:'#7f90d0',16:'#5a6fc0',14:'#a9b4d6',0:'#dfe5f6'},road:'#8d9bd2',road2:'#1f36a0',wall:'#e0202a',ink:'#142a8c',lit:'#ffffff',shade:'#a9b6e4',roof:{22:'#142a8c',20:'#142a8c',26:'#142a8c',24:'#142a8c',18:'#142a8c',16:'#142a8c',14:'#142a8c',0:'#142a8c'},tree:'#142a8c',tree2:'#142a8c',ui:'#ffffff',fg:'#142a8c',dim:'#6474b4'}};

// one building per style: 22 dome, 20 spire, 26 block, 24 pagoda, 18 steps, 16 battlements, 14 lean-to, 0 no version
function building(x,X,Y,w,h,v,C){
  const R=(c,a,b,p,q)=>{x.fillStyle=c;x.fillRect(X+a,Y+b,p,q)},big=w>16;
  const RH_={20:big?.5:.45,24:.44,18:.38,14:.3}[v]??.34,flat={26:.14,16:.2,0:.12}[v],rh=flat?Math.max(2,Math.round(h*flat)):Math.round(h*RH_),bh=h-rh,c=w/2;
  R(C.ink,0,rh,w,bh);R(C.lit,1,rh,w-2,bh-1);const s=Math.ceil(w*.34);R(C.shade,w-1-s,rh,s,bh-1);
  if(v===16){R(C.ink,0,0,w,rh);R(C.roof[v],1,1,w-2,rh-1);const k=big?4:2;for(let a=k;a<w-1;a+=k*2)R(C.g[v],a,0,k,Math.max(1,rh>>1))}
  else if(v===14)for(let r=0;r<rh;r++){const q=Math.max(2,Math.round((r+1)/rh*w));R(C.ink,w-q,r,q,1);if(q>2)R(C.roof[v],w-q+1,r,q-2,1)}
  else for(let r=0;r<rh;r++){const t=(r+1)/rh,half=rh/2,q=v===24?Math.max(1,Math.round((r<half?.72*(r+1)/half:.45+.55*(r-half+1)/half)*c)):v===18?Math.max(2,Math.round(Math.ceil(t*3)/3*c)):v===0?Math.round(c):v===20?Math.max(1,Math.round(t*c)):v===26?Math.round(c*(r<rh/2&&big?.55:1)):Math.round(Math.sqrt(1-(1-t)*(1-t))*c);
    R(C.ink,c-q,r,q*2,1);if(q>1)R(C.roof[v],c-q+1,r,q*2-2,1);if(big&&q>3&&v!==26)R(C.ink,c+Math.round(q*.4),r,1,1)}
  if(w>8){const st=big?5:4;for(let r=rh+3;r<h-(big?9:4);r+=st)for(let a=3;a<w-3;a+=st)R(C.ink,a,r,big?2:1.0,big?3:2)}
  if(big){R(C.ink,c-3,h-7,6,7);R(C.roof[v],c-2,h-6,4,6);R(C.ink,0,rh,w,1);
    if(v===26){R(C.ink,c-1,-6,2,6);R(C.ink,c-4,-4,8,1)}else if(v===22||v===24){R(C.ink,c-1,-4,2,4)}else if(v===16){R(C.ink,c-1,-7,1,8);R(C.wall,c,-7,5,3)}}
  else R(C.ink,c-1,h-3,2,3);
}
function tree(x,X,Y,C,k){const R=(c,a,b,p,q)=>{x.fillStyle=c;x.fillRect(X+a,Y+b,p,q)};
  if(k){R(C.tree,2,-2,4,7);R(C.tree,1,0,6,4);R(C.tree2,4,-1,2,6)}else{R(C.tree,3,-3,2,2);R(C.tree,2,-1,4,3);R(C.tree,1,2,6,3);R(C.tree2,4,-1,2,6)}R(C.ink,3,5,2,3)}
function ground(x,X,Y,v,C,n=1){x.fillStyle=C.g[v];x.fillRect(X,Y,8,8);x.fillStyle=C.t[v];
  if(v===20)for(let i=0;i<8;i+=1){if(i%4===0||1)x.fillRect(X+(7-i),Y+i,1,1)}
  else if(v===26){x.fillRect(X+1,Y+1,2,2);x.fillRect(X+5,Y+5,2,2)}
  else if(v===24){x.fillRect(X+1,Y+2,3,1);x.fillRect(X+5,Y+6,3,1)}
  else if(v===18){x.fillRect(X+2,Y+1,1,3);x.fillRect(X+6,Y+5,1,3)}
  else if(v===16){x.fillRect(X+3,Y+2,1,3);x.fillRect(X+2,Y+3,3,1)}
  else if(v===14){if(n>.4){x.fillRect(X+2,Y+2,1,1);x.fillRect(X+3,Y+3,1,1);x.fillRect(X+3,Y+1,1,1);x.fillRect(X+6,Y+6,1,1)}}
  else if(n>.72){x.fillRect(X+2,Y+5,1,2);x.fillRect(X+4,Y+4,1,3)}}
function street(x,X,Y,k,C){x.fillStyle=k===2?C.road2:C.road;
  if(k===2)for(let j=0;j<8;j+=2)for(let i=0;i<4;i++)x.fillRect(X+i*2+(j/2%2),Y+j,1,1.0*(1)),x.fillRect(X+i*2+(j/2%2),Y+j+1,1,1);
  else for(let j=1;j<8;j+=4)for(let i=0;i<2;i++)x.fillRect(X+1+i*4+(j>4?2:0),Y+j,2,1)}
function sea(x,X,Y,n,C,fr,lake){x.fillStyle=lake?C.lake:C.sea;x.fillRect(X,Y,8,8);if(n>.86){x.fillStyle=C.wave;const o=fr?1:0;x.fillRect(X+o,Y+4,2,1);x.fillRect(X+2+o,Y+3,2,1);x.fillRect(X+4+o,Y+4,2,1)}}

const wet=(x,y)=>{const o=x<GW&&y<GH?occ[y*GW+x]:-1;return o>=0&&homes[o].lake!==undefined};
function render(cv,C,L,fr=0){cv.width=GW*T;cv.height=GH*T;const x=cv.getContext('2d'),bv=blocks.map(b=>says(b.files[0]));
  for(let y=0;y<GH;y++)for(let i=0;i<GW;i++){const b=at(i,y),X=i*T,Y=y*T,n=rnd(i,y);
    if(b<0){sea(x,X,Y,n,C,fr);continue}
    ground(x,X,Y,bv[b],C,n);const o=occ[y*GW+i];
    if(o>=0&&homes[o].lake!==undefined){sea(x,X,Y,n+.12,C,fr,1)}
    else if(L.roads&&road[y*GW+i])street(x,X,Y,road[y*GW+i],C)}
  for(let y=0;y<GH;y++)for(let i=0;i<GW;i++){const b=at(i,y),X=i*T,Y=y*T;
    for(const [p,q] of [[1,0],[0,1]]){const n=at(i+p,y+q);if(b===n&&wet(i,y)===wet(i+p,y+q))continue;
      if(b<0||n<0||wet(i,y)!==wet(i+p,y+q)){x.fillStyle=C.ink;p?x.fillRect(X+7,Y,2,8):x.fillRect(X,Y+7,8,2)}
      else if(L.borders&&bv[b]!==bv[n]){x.fillStyle=C.wall;if(p){x.fillRect(X+6,Y-1,3,10);x.fillRect(X+9,Y+1,1,3)}else{x.fillRect(X-1,Y+6,10,3);x.fillRect(X+1,Y+5,3,1)}}}}
  // ferry route to the island
  x.fillStyle=C.lit;if(hasMe)for(let i=RW+12;i<RW+33;i++){const X=i*T,Y=Math.round(IY+Math.sin((i-RW-12)/21*Math.PI)*4)*T;if(at(i,Y/T)<0)x.fillRect(X+(fr?2:0),Y+3,4,2)}
  for(const h of homes){if(h.lake!==undefined)continue;const X=h.x*T,Y=h.y*T,f=h.f;
    if(isTest(f.path)){if(L.tests)tree(x,X,Y,C,f.i%2)}
    else if(f.path in SAYS)building(x,X,Y,24,40,says(f),C);
    else if(L.houses)building(x,X+(h.w>1?1:0),Y,h.w*T-(h.w>1?2:0),h.h*T,says(f),C)}
}
const teach=(k,set)=>{ver[k]=set;refresh()};
return {NAME,SHA,SAYS,T,GW,GH,ME,F,ver,homes,homeOf,districts,blocks,cell,road,occ,lost,THEMES,isLock,isTest,speaker,spoken,says,styleOf,teach,picked:()=>picked,building,tree,ground,street,sea,render};
}
