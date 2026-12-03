'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {grooveSelectorOf}=require('../dist/src/models');
const steps=()=>[6,6,...Array(14).fill(null)];
test('Groove computes swing from required TIC and PPQ inputs with fixed ownership',()=>{
 for(const ppq of [24,48,96,192]){
  const input=steps(),g=new api.Groove({steps:input,ppq});input[0]=1;
  assert.equal(g.steps[0],6);assert.deepEqual(g.swing,[50,...Array(7).fill(null)]);
  for(const copy of [g.clone(),new api.Groove(g)]){assert.deepEqual(copy,g);assert.notEqual(copy.steps,g.steps);assert.notEqual(copy.swing,g.swing);assert.equal(grooveSelectorOf(copy),grooveSelectorOf(g));}
  assert.throws(()=>{g.steps[0]=1},TypeError);assert.throws(()=>g.steps.push(1),TypeError);assert.throws(()=>{g.ppq=48},TypeError);assert.throws(()=>{g.swing=[]},TypeError);
 }
 const g=new api.Groove({ppq:96,steps:[5,18,0,6,6,null,8,4,1,254,254,1,7,6,null,null]});
 assert.deepEqual(g.swing,[21.7,null,null,66.6,0.3,99.6,53.8,null]);
});
test('Groove authoring rejects derived inputs, invalid PPQ and invalid TIC shapes',()=>{
 for(const ppq of [null,0,1,4,255,25,24.5,'24',true,NaN,Infinity,1n,Symbol('bad')])assert.throws(()=>new api.Groove({steps:steps(),ppq}),api.M8ValidationError);
 for(const input of [null,[],{ppq:24,steps:steps(),swing:Array(8).fill(50)},{ppq:24,steps:Array(16)},{ppq:24,steps:steps().slice(1)}])assert.throws(()=>new api.Groove(input),api.M8ValidationError);
 for(const tick of [-1,255,0.5,'1',undefined,NaN,Infinity,true,1n,Symbol('bad')])assert.throws(()=>new api.Groove({ppq:24,steps:[tick,...steps().slice(1)]}),api.M8ValidationError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} unknown PPQ selectors survive Groove and Song copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 // First and last selector offsets established by the PPQ bank fixtures.
 bytes[0x1b6a6]=4;bytes[0x1b6c5]=255;
 const song=api.readSong(bytes);
 for(const copy of [song,song.clone(),fixtureConstruct(api.Song, song)])for(const [index,selector] of [[0,4],[31,255]]){
  const g=copy.grooves[index];assert.equal(g.ppq,undefined);assert.equal(grooveSelectorOf(g),selector);
  for(const c of [g.clone(),new api.Groove(g)]){assert.equal(c.ppq,undefined);assert.equal(grooveSelectorOf(c),selector);assert.deepEqual(c.swing,g.swing);}
  assert.equal(new api.Groove({steps:g.steps,ppq:g.ppq}).ppq,24); // Plain undefined requests a default; instance copies preserve the unknown selector.
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 const {scale,key,metadata:_sourceMetadata,...fields}=song;
 const author=fixtureConstruct(api.Song, {...fields,key:key.value,grooves:song.grooves.map(g=>({steps:g.steps,ppq:96}))});
 assert.equal(author.grooves[0].ppq,96);assert.equal(grooveSelectorOf(author.grooves[0]),2);
 assert.throws(()=>fixtureConstruct(api.Song, {...fields,key:key.value,grooves:song.grooves.map(g=>({...g}))}),api.M8ValidationError);
});
for(const [range,names] of [['6.5.x',['GROOVES']],['6.6.x',['PPQ_A','PPQ_B','PPQ_C','PPQ_D','PPQ_E','PPQ_F','SWING_ZERO_A','SWING_ZERO_B','SWING_UNSET','SWING_AFTER','SWING_96']]])test(`${range} Groove construction matches PPQ and swing fixtures`,()=>{
 for(const name of names){const song=api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));for(const g of song.grooves)assert.deepEqual(new api.Groove({steps:g.steps,ppq:g.ppq}),g);}
});

test('every unknown PPQ selector stays private and survives standalone copies',()=>{
 const {grooveFromValues}=require('../dist/src/models');
 for(let selector=4;selector<=255;selector++){
  const g=grooveFromValues({steps:steps(),ppq:undefined,swing:[]},selector);
  for(const copy of [g,g.clone(),new api.Groove(g)]){assert.equal(copy.ppq,undefined);assert.equal(grooveSelectorOf(copy),selector);assert.equal(copy.swing[0],50);}
 }
 assert.equal(api.grooveFromValues,undefined);assert.equal(api.grooveSelectorOf,undefined);
});
