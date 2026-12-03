'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {hypersynthStoredValues:stored,hypersynthParametersFromValues:hydrate}=require('../dist/src/models');
const options=(index=0,layout='6.0.2')=>({shape:layout==='6.0.1'?undefined:0,shift:128,swarm:0,width:0,subosc:128,scaleIndex:0,currentChordIndex:index,chords:Array.from({length:16},(_,i)=>({intervals:Array.from({length:6},(_,n)=>({value:i*6+n,enabled:n===0}))}))});
const load=()=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_CHORD_A.m8i`));
for(const layout of ['6.0.1','6.0.2'])test(`new ${layout} parameters derive current intervals from every selected bank slot`,()=>{
 for(let i=0;i<16;i++) {
  const input=options(i,layout),p=new api.HypersynthParameters(input,{schemaVersion:layout});
  assert.equal(p.currentChord,p.chords[i]);
  assert.deepEqual(stored(p).currentChord,{index:i,intervals:input.chords[i].intervals.map(entry=>entry.value)});
  assert.equal(stored(p).chords[i].enabledIntervals,0xc1);
  input.chords[i].intervals[0].value=255;assert.equal(p.currentChord[0].value,i*6);
  p.currentChord[1].value=254;assert.equal(stored(p).currentChord.intervals[1],254);
  assert.equal(stored(p).chords[i].intervals[1],254);
 }
});
test('public options reject duplicate records, unknown selections and hydration escape flags',()=>{
 for(const index of [null,true,'0',NaN,Infinity,-1,16,255,0.5])
  assert.throws(()=>new api.HypersynthParameters({...options(),currentChordIndex:index},{schemaVersion: '6.0.2'}),e=>e instanceof api.M8ValidationError && diagnosticLocation(e)==='HypersynthParameters.currentChordIndex');
 const base=options();delete base.currentChordIndex;
 assert.equal(new api.HypersynthParameters(base,{schemaVersion: '6.0.2'}).currentChordIndex,0);
 for(const extra of [{currentChord:{index:0,intervals:[1,2,3,4,5,6]}},{hydrate:true},{skipValidation:true}])
  assert.throws(()=>new api.HypersynthParameters({...options(),...extra},{schemaVersion: '6.0.2'}),api.M8ValidationError);
 assert.throws(()=>new api.HypersynthParameters({...options(),shape:255},{schemaVersion: '6.0.2'}),api.M8ValidationError);
 for(const key of ['HypersynthCurrentChord','HypersynthParametersState','HypersynthState','hypersynthParametersFromValues','hypersynthStoredValues'])assert.equal(api[key],undefined);
});
test('hydration still validates storage shape, ranges and layout',()=>{
 const original=stored(load().parameters);
 for(const record of [
  {...original,currentChord:{index:256,intervals:[0,0,0,0,0,0]}},
  {...original,currentChord:{index:0,intervals:[0,0,0,0,0,256]}},
  {...original,currentChord:{index:0,intervals:new Array(6)}},
  {...original,chords:original.chords.slice(1)},
  {...original,shift:-1},
  {...original,shape:undefined},
 ])assert.throws(()=>hydrate(record,'6.0.2'),api.M8ValidationError);
 assert.throws(()=>hydrate(original,'6.6.x'),api.M8ValidationError);
 assert.throws(()=>hydrate(original,'6.0.1'),api.M8ValidationError);
 const input=structuredClone(original);input.shape=255;input.currentChord={index:255,intervals:[77,66,55,44,33,22]};
 const p=hydrate(input,'6.0.2'),expected=structuredClone(input);
 input.currentChord.intervals[0]=1;input.chords[0].intervals[0]=1;
 for(const copy of [p,p.clone(),new api.HypersynthParameters(p)])assert.deepEqual(stored(copy),expected);
 p.shift=5;assert.deepEqual(stored(p).currentChord,expected.currentChord);
 p.currentChordIndex=0;assert.deepEqual(stored(p).currentChord.intervals,expected.chords[0].intervals);
});
test('whole instruments accept owned parameters, copy stored differences and reject raw records',()=>{
 const instrument=load(),snapshot=structuredClone(stored(instrument.parameters));
 snapshot.currentChord.intervals[0]=77;snapshot.shape=255;
 const p=hydrate(snapshot,'6.0.2');
 const {type,metadata,...shared}=instrument;
 const next=fixtureConstruct(api.Hypersynth, {...shared,parameters:p});
 assert.deepEqual(stored(next.parameters),snapshot);assert.notEqual(next.parameters,p);
 next.parameters.currentChord[1].value=42;assert.equal(stored(next.parameters).currentChord.intervals[0],77);assert.notEqual(p.currentChord[1].value,42);
 for(const parameters of [snapshot,{...p},Object.create(api.HypersynthParameters.prototype)])
  assert.throws(()=>fixtureConstruct(api.Hypersynth, {...shared,parameters}),api.M8ValidationError);
});
test('Song read and clone preserve both records, reserved bits and original source bytes',()=>{
 for(const range of ['6.5.x','6.6.x']) {
  const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
  const inst=fs.readFileSync(`${root}/fixtures/${range}/instruments/HYP_DEFAULT.m8i`);
  inst[0x20]=255;inst[0x21]=77;inst[0x65]=0xc0;
  if(range==='6.6.x')inst[0x39]=255;
  inst.copy(songBytes,80446,14,229);
  const song=api.readSong(songBytes),original=stored(song.instruments[0].parameters);
  for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]) {
   assert.deepEqual(stored(copy.instruments[0].parameters),original);
   assert.deepEqual(copy.instruments[0].metadata.source.bytes,song.instruments[0].metadata.source.bytes);
   copy.instruments[0].parameters.currentChordIndex=0;
   copy.instruments[0].parameters.currentChord[0].value=42;
   assert.deepEqual(stored(song.instruments[0].parameters),original);
  }
  assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
 }
});

test('new chord upper bits match every bank entry in both default fixtures',()=>{
 for(const range of ['6.5.x','6.6.x']) {
  const original=api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/HYP_DEFAULT.m8i`));
  const authored=new api.HypersynthParameters(options(0,range==='6.5.x'?'6.0.1':'6.0.2'),{schemaVersion:range==='6.5.x'?'6.0.1':'6.0.2'});
  const a=stored(authored),b=stored(original.parameters);
  for(let i=0;i<16;i++)assert.equal(a.chords[i].enabledIntervals&0xc0,b.chords[i].enabledIntervals&0xc0);
 }
});
