'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
 const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
// Internal storage adapter is deliberately absent from the public package API.
const {hypersynthStoredValues:stored}=require('../dist/src/models');
const bytes=suffix=>fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_CHORD_${suffix}.m8i`);
const load=suffix=>api.readInstrument(bytes(suffix));
const values=()=>({intervals:[0,1,2,3,4,255].map(value=>({value,enabled:false}))});
test('selection, selected-note edit and enablement reproduce A/B/C storage evidence',()=>{
 const original=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/HYP_PARAMS.m8i`));
 original.parameters.currentChordIndex=0;
 const a=load('A'),b=load('B'),c=load('C');
 assert.deepEqual(stored(original.parameters).currentChord,stored(a.parameters).currentChord);
 assert.deepEqual(stored(original.parameters).chords,stored(a.parameters).chords);
 const p=a.parameters,source=a.metadata.source.bytes;
 assert.equal(p.currentChord,p.chords[0]);assert.equal(p.currentChord[0].enabled,false);
 p.currentChord[1].value=0xfd;
 assert.deepEqual(stored(p),stored(b.parameters));
 p.currentChord[0].enable();
 assert.deepEqual(stored(p),stored(c.parameters));
 assert.deepEqual(a.metadata.source.bytes,source);
});
test('Chord and ChordInterval validate in JavaScript and protect fixed ownership',()=>{
 const input=values(),chord=new api.Chord(input);input.intervals[0].value=77;
 assert.equal(chord.length,6);assert.equal(chord[0].value,0);
 assert.deepEqual([...chord].map(n=>n.value),[0,1,2,3,4,255]);
 assert.ok([...chord].every(n=>n instanceof api.ChordInterval));
 for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,true,'1',{}]){
  if(value!==undefined)assert.throws(()=>new api.ChordInterval({value,enabled:true}),api.M8ValidationError);
  assert.throws(()=>{chord[0].value=value},api.M8ValidationError);assert.equal(chord[0].value,0);
  if(value!==undefined)assert.throws(()=>new api.Chord({...values(),intervals:[value,1,2,3,4,5].map(value=>({value,enabled:false}))}),api.M8ValidationError);
 }
 for(const enabled of [0,1,null,undefined,'true',{}]){
  if(enabled!==undefined)assert.throws(()=>new api.ChordInterval({value:0,enabled}),api.M8ValidationError);
  assert.throws(()=>{chord[0].enabled=enabled},TypeError);assert.equal(chord[0].enabled,false);
 }
 for(const intervals of [[],[0],new Array(6),[0,0,0,0,0,0,0]])assert.throws(()=>new api.Chord({intervals}),api.M8ValidationError);
 for(const mask of [0,63,255,-1,256,null,1.5,'255'])assert.throws(()=>new api.Chord({enabledIntervals:mask,intervals:values().intervals}),api.M8ValidationError);
 assert.throws(()=>new api.Chord({...values(),extra:1}),api.M8ValidationError);
 for(const action of [()=>{chord[0]=chord[1]},()=>{chord[6]=chord[0]},()=>{chord.length=0},()=>{delete chord[0]},()=>Array.prototype.push.call(chord,chord[0])])assert.throws(action,TypeError);
 assert.equal(chord[6],undefined);
 chord[0].value=255;assert.equal(chord[0].enabled,false);
 chord[0].enable();chord[0].disable();assert.equal(chord[0].value,255);
});
test('all chord slots and note positions synchronize only the selected edited value',()=>{
 const p=load('A').parameters;
 for(let slot=0;slot<16;slot++){
  p.currentChordIndex=slot;assert.equal(p.currentChord,p.chords[slot]);
  for(let n=0;n<6;n++){
   p.chords[slot][n].value=slot*6+n;
   assert.equal(stored(p).currentChord.intervals[n],slot*6+n);
   const current=stored(p).currentChord;
   p.chords[(slot+1)%16][n].value=254;
   assert.deepEqual(stored(p).currentChord,current);
   p.chords[slot][n].disable();assert.deepEqual(stored(p).currentChord,current);
   p.chords[slot][n].enable();assert.deepEqual(stored(p).currentChord,current);
   assert.equal(stored(p).chords[slot].enabledIntervals&0xc0,0xc0);
  }
 }
 for(const index of [-1,16,255,0.5,null,undefined,'0',true,NaN]){
  const before=stored(p);assert.throws(()=>{p.currentChordIndex=index},api.M8ValidationError);assert.deepEqual(stored(p),before);
 }
 assert.throws(()=>{p.chords[0]=p.chords[1]},TypeError);assert.throws(()=>p.chords.pop(),TypeError);
});
test('mismatched current records and unknown indices survive reading and every copy path',()=>{
 for(const index of [0,255]){
  const input=bytes('A');input[0x20]=index;input[0x21]=77;input[0x22]=66;input[0x65]=0x80;
  const i=api.readInstrument(input),p=i.parameters;
  assert.equal(p.currentChordIndex,index);assert.equal(p.currentChord,index===0?p.chords[0]:undefined);
  const expected=stored(p);
  for(const copy of [p.clone(),new api.HypersynthParameters(p),i.clone().parameters,fixtureConstruct(api.Hypersynth, i).parameters])assert.deepEqual(stored(copy),expected);
  p.shift=4;i.name='EDIT';assert.deepEqual(stored(p).currentChord,expected.currentChord);
  p.chords[0][0].enable();assert.deepEqual(stored(p).currentChord,expected.currentChord);
  assert.equal(stored(p).chords[0].enabledIntervals,0x81);
  p.chords[0][1].value=12;
  assert.equal(stored(p).currentChord.intervals[0],77);assert.equal(stored(p).currentChord.intervals[1],index===0?12:66);
  p.currentChordIndex=0;assert.deepEqual(stored(p).currentChord.intervals,stored(p).chords[0].intervals);
 }
 assert.equal(api.hypersynthStoredValues,undefined);
});
test('clones are independent and callbacks remain bound to the new owner',()=>{
 const i=load('A'),p=i.parameters;
 for(const copy of [p.clone(),new api.HypersynthParameters(p),i.clone().parameters,fixtureConstruct(api.Hypersynth, i).parameters]){
  assert.notEqual(copy.chords,p.chords);assert.notEqual(copy.chords[0],p.chords[0]);assert.notEqual(copy.chords[0][0],p.chords[0][0]);
  copy.chords[0][0].value=42;copy.chords[0][0].enable();
  assert.equal(stored(copy).currentChord.intervals[0],42);assert.equal(stored(p).currentChord.intervals[0],0);assert.equal(p.chords[0][0].enabled,false);
 }
 for(const chord of [p.chords[0].clone(),new api.Chord(p.chords[0])]){chord[0].value=99;assert.equal(p.chords[0][0].value,0);}
 const note=p.chords[0][0].clone();note.enable();note.value=22;assert.equal(p.chords[0][0].enabled,false);
 const raw=stored(p);assert.throws(()=>{raw.currentChord.intervals[0]=33},TypeError);
});
for(const range of ['6.5.x','6.6.x'])test(`embedded Hypersynth editing and Song copying remain independent ${range}`,()=>{
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 const inst=fs.readFileSync(`${root}/fixtures/${range}/instruments/HYP_DEFAULT.m8i`);inst[0x21]=77;
 inst.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes),copy=fixtureConstruct(api.Song, song),p=song.instruments[0].parameters,q=copy.instruments[0].parameters;
 assert.equal(stored(q).currentChord.intervals[0],77);
 p.chords[0][0].value=99;assert.equal(stored(p).currentChord.intervals[0],99);assert.equal(stored(q).currentChord.intervals[0],77);
 q.currentChordIndex=1;q.chords[1][5].value=33;assert.equal(stored(q).currentChord.intervals[5],33);assert.equal(p.currentChordIndex,0);
});
