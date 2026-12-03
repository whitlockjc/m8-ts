'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const state=c=>c.rows.map(r=>({phrase:r.phrase,transpose:r.transpose}));
for(const range of ['6.5.x','6.6.x'])test(`${range}: canonical Chain defaults match M8 and preserve Song writer bytes`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),chain=new api.Chain();
 assert.deepEqual(state(chain),state(song.chains[0]));song.setChain(0,chain);assert.deepEqual(Buffer.from(api.writeSong(song)),bytes);
});
test('Chain defaults and partial controls are independent; setters do not default',()=>{
 assert.deepEqual({...new api.ChainRow()},{phrase:null,transpose:0});
 assert.deepEqual({...new api.ChainRow({phrase:0})},{phrase:0,transpose:0});
 assert.deepEqual({...new api.ChainRow({phrase:undefined,transpose:undefined})},{phrase:null,transpose:0});
 const a=new api.Chain(),b=new api.Chain();a.rows[0].phrase=0;a.rows[0].transpose=255;
 assert.equal(a.rows[1].phrase,null);assert.equal(b.rows[0].phrase,null);const copy=a.clone();copy.rows[0].phrase=1;assert.equal(a.rows[0].phrase,0);
 for(const field of ['phrase','transpose'])assert.throws(()=>{a.rows[0][field]=undefined},api.M8ValidationError);
 assert.throws(()=>a.rows.pop(),TypeError);
});
test('Chain overrides validate and supplied collections remain complete',()=>{
 for(const options of [null,[],{phrase:255},{phrase:'0'},{transpose:null},{transpose:256},{extra:1}])assert.throws(()=>new api.ChainRow(options),api.M8ValidationError);
 for(const rows of [null,[],Array(16),Array(16).fill(undefined),Array(15).fill({})])assert.throws(()=>new api.Chain({rows}),api.M8ValidationError);
 assert.equal(new api.Chain({rows:Array.from({length:16},()=>({transpose:1}))}).rows[15].transpose,1);
});
