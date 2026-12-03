'use strict';
// Observational benchmark, not a timing assertion or a replacement for tests.
// Run after npm run build; defaults mirror the full fixture round-trip workflow.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const api=require('../dist/src'),{root,verifySource}=require('./source.cjs');
verifySource();
const fixture=process.argv[2] || '6.6.x/songs/DEFAULT.m8s';
const input=fs.readFileSync(path.resolve(root,'fixtures',fixture));
const rounds=[];
for(let iteration=0;iteration<4;iteration++) {
 const timings={};
 const timed=(name,fn)=>{const start=performance.now();const result=fn();timings[name]=performance.now()-start;return result;};
 const song=timed('binary.read',()=>api.readSong(input));
 for(const format of ['json','yaml']) {
  const text=timed(`${format}.write`,()=>api.writeSong(song,{format}));
  const restored=timed(`${format}.read`,()=>api.readSong(text,{format}));
  const output=timed(`${format}.binaryWrite`,()=>api.writeSong(restored));
  assert.deepEqual(Buffer.from(output),input,`${format} output must preserve every byte`);
 }
 rounds.push(timings);
 console.log(JSON.stringify({iteration,cold:iteration===0,timingsMs:timings}));
}
const median=values=>values.toSorted((a,b)=>a-b)[Math.floor(values.length/2)];
console.log(JSON.stringify({fixture,node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,
 warmMedianMs:Object.fromEntries(Object.keys(rounds[0]).map(key=>[key,median(rounds.slice(1).map(r=>r[key]))])),
 warmMedianTotalMs:median(rounds.slice(1).map(r=>Object.values(r).reduce((a,b)=>a+b,0))),exactRoundTrips:8}));
