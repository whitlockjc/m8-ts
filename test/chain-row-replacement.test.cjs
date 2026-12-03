'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(version,name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
const state=c=>c.rows.map(r=>({phrase:r.phrase,transpose:r.transpose}));
for(const version of ['6.5.x','6.6.x'])test(`${version} row replacement copies fixture values and leaves Song references intact`,()=>{
 const song=load(version),fixture=load('6.5.x','CHAINS'),chain=song.chains[0];
 const phrases=song.phrases,rows=song.rows,bank=song.chains,source=song.metadata.source.bytes;
 for(const index of [0,15]){
  const before=chain.rows,previous=before[index],input=fixture.chains[254].rows[index],original={phrase:input.phrase,transpose:input.transpose};
  const installed=chain.setRow(index,input);
  assert.equal(chain.rows[index],installed);assert.notEqual(installed,input);
  assert.deepEqual({phrase:installed.phrase,transpose:installed.transpose},original);
  for(let i=0;i<16;i++)if(i!==index)assert.equal(chain.rows[i],before[i]);
  assert.equal(before,chain.rows);assert.notEqual(previous,installed);
  installed.transpose=(input.transpose+1)%256;assert.equal(input.transpose,original.transpose);
  input.phrase=null;assert.equal(installed.phrase,original.phrase);
 }
 assert.equal(song.chains,bank);assert.equal(song.rows,rows);assert.equal(song.phrases,phrases);
 for(const copy of [chain.clone(),new api.Chain(chain),song.clone().chains[0],fixtureConstruct(api.Song, song).chains[0]]){
  assert.deepEqual(state(copy),state(chain));assert.notEqual(copy.rows,chain.rows);
  copy.rows[0].transpose=(chain.rows[0].transpose+1)%256;
  assert.notEqual(copy.rows[0].transpose,chain.rows[0].transpose);
  copy.setRow(15,new api.ChainRow({phrase:null,transpose:0}));assert.notEqual(copy.rows[15],chain.rows[15]);
 }
 assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{chain.rows=[]},TypeError);assert.throws(()=>{chain.rows[0]=fixture.chains[0].rows[0]},TypeError);
 assert.throws(()=>chain.rows.pop(),TypeError);assert.throws(()=>{chain.rows.length=1},TypeError);
});
test('row replacement rejects invalid inputs atomically and independently copies a same-slot row',()=>{
 const chain=new api.Chain({rows:Array.from({length:16},()=>({phrase:null,transpose:0}))}),before=chain.rows;
 for(const index of [-1,16,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()]){
  assert.throws(()=>chain.setRow(index,before[0]),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Chain.setRow.index');assert.equal(chain.rows,before);
 }
 for(const row of [null,undefined,{},[],{phrase:0,transpose:0},Object.create(api.ChainRow.prototype),new api.FX({command:0,value:0})]){
  assert.throws(()=>chain.setRow(0,row),api.M8ValidationError);assert.equal(chain.rows,before);
 }
 const previous=before[0],copy=chain.setRow(0,previous);assert.notEqual(copy,previous);assert.equal(copy,chain.rows[0]);
});
test('all stored Chain reference and transpose bytes survive replacement, including rows after unset',()=>{
 const chain=new api.Chain({rows:Array.from({length:16},()=>({phrase:null,transpose:0}))});
 for(let value=0;value<256;value++){
  const row=new api.ChainRow({phrase:value===255?null:value,transpose:value});
  chain.setRow(value%16,row);assert.equal(chain.rows[value%16].phrase,row.phrase);assert.equal(chain.rows[value%16].transpose,value);
 }
 const later=chain.rows.slice(1);chain.setRow(0,new api.ChainRow({phrase:null,transpose:255}));
 assert.deepEqual(chain.rows.slice(1),later);assert.deepEqual(state(chain.clone()),state(chain));
});
