'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
test('ChainRow setters cover all valid codes and reject invalid edits atomically',()=>{
 const row=new api.ChainRow({phrase:7,transpose:9});
 for(let value=0;value<256;value++){
  row.transpose=value;assert.equal(row.transpose,value);
  if(value<255){row.phrase=value;assert.equal(row.phrase,value);}
 }
 row.phrase=null;assert.equal(row.phrase,null);assert.equal(row.transpose,255);
 for(const [field,invalid] of [['phrase',[255,256,-1,0.5,NaN,Infinity,undefined,'00',true,{},[]]],['transpose',[256,-1,0.5,NaN,Infinity,null,undefined,'00',true,{},[]]]]){
  for(const value of invalid){
   const before={...row};
   assert.throws(()=>{row[field]=value},e=>e instanceof api.M8ValidationError && diagnosticLocation(e)===`ChainRow.${field}`);
   assert.deepEqual({...row},before);
  }
 }
 const copy=row.clone();copy.phrase=0;copy.transpose=0;
 assert.equal(row.phrase,null);assert.equal(row.transpose,255);
 assert.deepEqual({...copy},{phrase:0,transpose:0});
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Song Chain edits preserve fixed ownership and original bytes`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/${range==='6.5.x'?'CHAINS':'DEFAULT'}.m8s`);
 const song=api.readSong(bytes),original=song.clone(),chain=song.chains[0],row=chain.rows[0];
 const untouched={...original.chains[0].rows[0]};
 row.phrase=254;row.transpose=255;
 assert.deepEqual({...original.chains[0].rows[0]},untouched);
 const clone=song.clone();assert.deepEqual({...clone.chains[0].rows[0]},{phrase:254,transpose:255});
 clone.chains[0].rows[0].phrase=null;clone.chains[0].rows[0].transpose=0;
 assert.equal(row.phrase,254);assert.equal(row.transpose,255);
 const copiedChain=chain.clone();copiedChain.rows[0].phrase=1;assert.equal(row.phrase,254);
 assert.throws(()=>{chain.rows[0]=row.clone()},TypeError);assert.throws(()=>chain.rows.pop(),TypeError);
 assert.throws(()=>{song.chains[0]=chain.clone()},TypeError);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);assert.deepEqual(Buffer.from(clone.metadata.source.bytes),bytes);
});
