'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const row=()=>({phrase:null,transpose:0});
test('ChainRow authoring accepts phrase references and every transpose byte',()=>{
 for(let transpose=0;transpose<256;transpose++)assert.equal(new api.ChainRow({phrase:254,transpose}).transpose,transpose);
 for(const phrase of [null,0,1,254])assert.equal(new api.ChainRow({phrase,transpose:0}).phrase,phrase);
 for(const phrase of [-1,255,256,0.5,NaN,'00',{}])assert.throws(()=>new api.ChainRow({...row(),phrase}),api.M8ValidationError);
 for(const transpose of [null,-1,256,0.5,NaN,'00'])assert.throws(()=>new api.ChainRow({...row(),transpose}),api.M8ValidationError);
 for(const input of [null,[],{...row(),raw:{}},{...row(),display:'00'}])assert.throws(()=>new api.ChainRow(input),api.M8ValidationError);
});
test('Chain validates complete fixed rows with indexed errors and independent copies',()=>{
 const r=new api.ChainRow(row()),c=new api.Chain({rows:Array(16).fill(r)}),copy=c.clone();
 assert.notEqual(c.rows[0],r);assert.notEqual(c.rows[0],c.rows[1]);assert.notEqual(copy.rows[0],c.rows[0]);assert.deepEqual(copy,c);
 assert.notEqual(r.clone(),r);assert.deepEqual(r.clone(),r);
 r.transpose=1;r.phrase=1;assert.equal(c.rows[0].transpose,0);assert.equal(c.rows[0].phrase,null);assert.throws(()=>c.rows.pop(),TypeError);
 for(const rows of [[],Array(16),Array(15).fill(row()),Array(17).fill(row())])assert.throws(()=>new api.Chain({rows}),api.M8ValidationError);
 assert.throws(()=>new api.Chain({rows:Array(16).fill(row()),raw:{}}),api.M8ValidationError);
 const rows=Array.from({length:16},row);rows[3].phrase=255;
 assert.throws(()=>new api.Chain({rows}),e=>diagnosticLocation(e)==='Chain.rows[3].phrase');
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Chain fixtures retain every row through reading and copying`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/${range==='6.5.x'?'CHAINS':'DEFAULT'}.m8s`),song=api.readSong(bytes),clone=song.clone();
 for(const index of [0,254]){
  const c=song.chains[index];
  for(const copy of [c.clone(),new api.Chain(c),new api.Chain({rows:c.rows}),clone.chains[index]]){
   assert.deepEqual(copy,c);assert.notEqual(copy.rows[0],c.rows[0]);
  }
 }
 const {scale,key,metadata:_sourceMetadata,...v}=song;const authored=fixtureConstruct(api.Song, {...v,key:key.value});assert.deepEqual(authored.chains,song.chains);
 assert.deepEqual(Buffer.from(clone.metadata.source.bytes),bytes);
});
