'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {scaleStateOf}=require('../dist/src/models');
const bytes=(range='6.5.x')=>fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
const inputs=song=>{const {scale,key,metadata,...rest}=song;return {...rest,key:key.value};};
test('Song accepts mixed Scale instances and authoring options with independent ownership',()=>{
 const source=api.readSong(bytes()),base=inputs(source),shared=new api.Scale({name:'SHARED'});
 const options={name:'OPTIONS',tune:442,intervals:Array.from({length:12},()=>({enabled:false,offset:0.25}))};
 const scales=Array.from({length:16},(_,i)=>i===0?options:i===1?{}:shared);
 const song=fixtureConstruct(api.Song, {...base,scales});
 assert.equal(song.scales[0].name,'OPTIONS');assert.equal(song.scales[0].tune,442);
 assert.equal(song.scales[0].intervals[0].offset,0.25);assert.equal(song.scales[0].intervals[0].enabled,false);
 assert.equal(song.scales[1].name,'CHROMATIC');assert.equal(song.scales[1].tune,440);
 assert.notEqual(song.scales[2],shared);assert.notEqual(song.scales[2],song.scales[3]);
 song.scales[2].name='EDIT';assert.equal(shared.name,'SHARED');assert.equal(song.scales[3].name,'SHARED');
 options.name='MUTATED';options.intervals[0].offset=4;scales[0]={};
 assert.equal(song.scales[0].name,'OPTIONS');assert.equal(song.scales[0].intervals[0].offset,0.25);
 song.scaleIndex=0;assert.equal(song.scale,song.scales[0]);
 assert.throws(()=>song.scales.pop(),TypeError);assert.throws(()=>{song.scales[0]=shared},TypeError);
});
test('Song rejects storage-shaped, sparse, wrong-type and invalid Scale inputs with indexed errors',()=>{
 const source=api.readSong(bytes()),base=inputs(source);
 const bad=[null,undefined,0,'scale',[],{enabledNotes:4095},{tuningOffsetHz:0},{display:{tuning:'440.00'}},
 {raw:{}},{name:null},{tune:NaN},{intervals:[]},{intervals:Array(12)},
 {intervals:Array.from({length:12},()=>({enabled:1}))},scaleStateOf(source.scales[0]),Object.create(api.Scale.prototype)];
 for(const entry of bad){const scales=[...source.scales];scales[3]=entry;
  assert.throws(()=>fixtureConstruct(api.Song, {...base,scales}),e=>e instanceof api.M8ValidationError && diagnosticLocation(e).startsWith('Song.scales[3]'));
 }
 for(const scales of [null,[],source.scales.slice(1),[...source.scales,{}],Array(16)])
  assert.throws(()=>fixtureConstruct(api.Song, {...base,scales}),e=>e instanceof api.M8ValidationError && diagnosticLocation(e).startsWith('Song.scales'));
});
test('Song reads Scale option getters once before validation and copying',()=>{
 const base=inputs(api.readSong(bytes()));let reads=0,bankReads=0;
 const options={get name(){return ++reads===1?'ONCE':null;}};
 const song=fixtureConstruct(api.Song, {...base,get scales(){bankReads++;return [options,...base.scales.slice(1)];}});
 assert.equal(reads,1);assert.equal(bankReads,1);assert.equal(song.scales[0].name,'ONCE');
});
for(const range of ['6.5.x','6.6.x'])test(`Song Scale hydration and copies retain hidden state ${range}`,()=>{
 const b=bytes(range),offset=0x1aa7e;
 b.writeUInt16LE(0xa5a5,offset);b[offset+26]=0x81;b.writeFloatLE(2**-40,offset+42);
 const source=api.readSong(b),expected=scaleStateOf(source.scales[0]);
 assert.equal(expected.enabledNotes,0xa5a5);assert.equal(expected.name,null);assert.equal(expected.tuningOffsetHz,2**-40);
 for(const song of [source.clone(),fixtureConstruct(api.Song, source),fixtureConstruct(api.Song, inputs(source))]){
  assert.deepEqual(scaleStateOf(song.scales[0]),expected);assert.notEqual(song.scales[0],source.scales[0]);
  song.scales[0].intervals[0].disable();
  assert.equal(scaleStateOf(song.scales[0]).enabledNotes&0xf000,0xa000);
  assert.equal(scaleStateOf(song.scales[0]).tuningOffsetHz,2**-40);assert.deepEqual(scaleStateOf(source.scales[0]),expected);
 }
 assert.deepEqual(Buffer.from(source.metadata.source.bytes),b);
});
