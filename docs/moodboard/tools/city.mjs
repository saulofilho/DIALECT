// Reads a git repository and writes city.js: files with lines and imports, and who declares a Node version.
// usage: node tools/city.mjs ../../../secscan
import {execFileSync as x} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';
import {detect} from '../../../src/detect.mjs';
const root=path.resolve(process.argv[2]);const files=x('git',['-C',root,'ls-files','-z']).toString().split('\0').filter(Boolean);
const bin=/\.(png|jpe?g|gif|ico|webp|woff2?|pdf|zip|mp4|svg)$/i,set=new Set(files);
const out=files.map(f=>{const p=path.join(root,f);if(!fs.existsSync(p)||fs.statSync(p).isDirectory())return null;
  if(bin.test(f))return[f,0,[]];const s=fs.readFileSync(p,'utf8'),imp=[];
  if(/\.[cm]?[jt]sx?$/.test(f))for(const m of s.matchAll(/(?:from|import|require\()\s*['"](\.[^'"]+)['"]/g)){const b=path.posix.normalize(path.posix.join(path.posix.dirname(f),m[1]));
    const h=['','.ts','.tsx','.js','.jsx','.mjs','/index.ts','/index.tsx','/index.js'].map(e=>b+e).find(q=>set.has(q));if(h&&!imp.includes(h))imp.push(h)}
  return[f,s.split('\n').length,imp]}).filter(Boolean);
const id=Object.fromEntries(out.map((o,i)=>[o[0],i]));out.forEach(o=>o[2]=o[2].map(h=>id[h]).filter(n=>n!==undefined));
// this board draws one version per file; ranges such as ">=20" have no drawing here
const says={};for(const f of detect(root,{machine:true}).found){
  if(f.set.length>1){console.warn('no drawing on the map:',f.file,f.raw);continue}
  if(f.file in says){console.warn('more than one version, keeping the first:',f.file,f.raw);continue}
  says[f.file]=[f.set[0],f.line,f.text]}
const sha=x('git',['-C',root,'rev-parse','--short','HEAD']).toString().trim();
fs.writeFileSync(new URL('../city.js',import.meta.url),`// ${path.basename(root)} ${sha}. [path, lines (0 = binary), imports]\nexport const NAME=${JSON.stringify(path.basename(root))},SHA=${JSON.stringify(sha)};\n// who declares a Node version, found by src/detect.mjs: [version, line, excerpt]\nexport const SAYS=${JSON.stringify(says)};\nexport const FILES=${JSON.stringify(out)};\n`);
const d={};out.forEach(o=>{const k=o[0].split('/').slice(0,-1).slice(0,3).join('/')||'.';(d[k]??=[0,0]);d[k][0]++;d[k][1]+=o[1]});
console.log(out.length,'files',out.reduce((a,o)=>a+o[2].length,0),'imports');console.log(d);
