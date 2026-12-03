'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(version,name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
const state=chain=>chain.rows.map(row=>({phrase:row.phrase,transpose:row.transpose}));
for(const version of ['6.5.x','6.6.x'])test(`${version} Chain replacement preserves references and owns all sixteen rows`,()=>{
 const song=load(version),fixture=load('6.5.x','CHAINS');
 song.rows[0].tracks[1].chain=0;song.rows[255].tracks[8].chain=254;
 const old=song.chains.slice(),source=song.metadata.source.bytes;
 const resources=['rows','phrases','instruments','tables','grooves','scales','eqs','midiMappings','midiSettings','mixer','effects'];
 const before=resources.map(key=>song[key]);
 const references=song.rows.map(row=>Object.values(row.tracks).map(track=>track.chain));
 for(const index of [0,254]){
  const input=fixture.chains[index],original=state(input),installed=song.setChain(index,input);
  assert.equal(song.chains[index],installed);assert.notEqual(installed,input);assert.notEqual(installed.rows,input.rows);
  assert.deepEqual(state(installed),original);assert.equal(installed.rows.length,16);
  for(let i=0;i<16;i++){
   assert.notEqual(installed.rows[i],input.rows[i]);installed.rows[i].transpose=(input.rows[i].transpose+1)%256;
  }
  assert.deepEqual(state(input),original);
  const clone=song.clone();assert.deepEqual(state(clone.chains[index]),state(installed));
  clone.chains[index].rows[0].transpose=(installed.rows[0].transpose+1)%256;
  assert.notEqual(clone.chains[index].rows[0].transpose,installed.rows[0].transpose);
  assert.throws(()=>installed.rows.pop(),TypeError);
 }
 for(let i=1;i<254;i++)assert.equal(song.chains[i],old[i]);assert.equal(old.length,255);
 assert.notEqual(old[0],song.chains[0]);assert.notEqual(old[254],song.chains[254]);
 resources.forEach((key,i)=>assert.equal(song[key],before[i]));
 assert.deepEqual(song.rows.map(row=>Object.values(row.tracks).map(track=>track.chain)),references);
 assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.chains[0]=fixture.chains[0]},TypeError);assert.throws(()=>song.chains.push(fixture.chains[0]),TypeError);
 assert.throws(()=>{song.chains.length=0},TypeError);assert.throws(()=>{song.chains=[]},TypeError);
});
test('invalid Chain replacement is atomic; same-slot replacement is copied',()=>{
 const song=load('6.5.x'),input=song.chains[0],bank=song.chains;
 for(const index of [-1,255,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])
  assert.throws(()=>song.setChain(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{rows:input.rows},Object.create(api.Chain.prototype),song.phrases[0]])
  assert.throws(()=>song.setChain(0,value),api.M8ValidationError);
 assert.equal(song.chains,bank);
 const copy=song.setChain(0,input);assert.notEqual(copy,input);assert.deepEqual(state(copy),state(input));
 for(let i=0;i<16;i++)assert.notEqual(copy.rows[i],input.rows[i]);
});
test('all stored phrase/transpose codes and rows after unset survive replacement and Song cloning',()=>{
 const song=load('6.6.x');
 // Synthetic boundary coverage complements the device-generated CHAINS fixture.
 for(let block=0;block<16;block++){
  const input=new api.Chain({rows:Array.from({length:16},(_,i)=>({phrase:block*16+i===255?null:block*16+i,transpose:block*16+i}))});
  const copy=song.setChain(block,input);assert.deepEqual(state(copy),state(input));
 }
 const afterUnset=new api.Chain({rows:Array.from({length:16},(_,i)=>({phrase:i===0?null:254,transpose:255-i}))});
 song.setChain(254,afterUnset);
 for(const clone of [song.clone(),fixtureConstruct(api.Song, song)]){
  for(let i=0;i<16;i++)assert.deepEqual(state(clone.chains[i]),state(song.chains[i]));
  assert.deepEqual(state(clone.chains[254]),state(afterUnset));
 }
});
