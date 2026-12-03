'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {hypersynthStoredValues:stored}=require('../dist/src/models');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/instruments/HYP_DEFAULT.m8i`);
const load=v=>api.readInstrument(bytes(v));
function independent(a,b){assert.notEqual(a,b);assert.deepEqual(stored(a),stored(b));assert.notEqual(a.chords,b.chords);for(let i=0;i<16;i++){assert.notEqual(a.chords[i],b.chords[i]);for(let n=0;n<6;n++)assert.notEqual(a.chords[i][n],b.chords[i][n])}}
for(const version of ['6.5.x','6.6.x'])test(`${version} Hypersynth replacement copies nested state and rejects invalid inputs`,()=>{
 const target=load(version),prior=target.parameters,source=load(version).parameters;source.currentChordIndex=0;source.chords[0][0].value=99;
 const keys=['metadata','filter','amplifier','mixer','table','modulators','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.parameters=source;const installed=target.parameters;independent(installed,source);assert.notEqual(installed,prior);
 source.chords[0][0].value=1;prior.shift=2;assert.equal(installed.chords[0][0].value,99);
 installed.chords[0][0].value=42;assert.equal(stored(installed).currentChord.intervals[0],42);assert.equal(source.chords[0][0].value,1);
 target.parameters=installed;independent(target.parameters,installed);installed.chords[0][0].value=43;assert.equal(target.parameters.chords[0][0].value,42);
 for(const value of [null,undefined,{},[],true,1,'parameters',stored(source),target.mixer,Object.create(api.HypersynthParameters.prototype)]){
  const current=target.parameters;assert.throws(()=>{target.parameters=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Hypersynth.parameters');assert.equal(target.parameters,current);
 }
 assert.throws(()=>target.parameters.chords.pop(),TypeError);assert.throws(()=>{target.parameters.chords[0]=source.chords[0]},TypeError);assert.throws(()=>{target.parameters.chords[0][0]=source.chords[0][0]},TypeError);
 for(const copy of [target.clone(),fixtureConstruct(api.Hypersynth, target)]){independent(copy.parameters,target.parameters);copy.parameters.chords[0][0].value=7;assert.equal(stored(copy.parameters).currentChord.intervals[0],7);assert.equal(target.parameters.chords[0][0].value,42)}
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} Hypersynth replacement preserves mismatches and outliers through Song copies`,()=>{
 for(const index of [0,255]){
  const raw=bytes(version);raw[0x20]=index;raw[0x21]=77;raw[0x22]=66;raw[0x65]=0x80;if(version==='6.6.x')raw[0x39]=255;
  const source=api.readInstrument(raw).parameters,expected=stored(source);
  const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
  const target=song.setInstrument(0,instrumentForSong(song, load(version))),mappings=song.midiMappings,table=target.table;target.parameters=source;
  for(const copy of [target,target.clone(),fixtureConstruct(api.Hypersynth, target),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
   independent(copy.parameters,source);assert.deepEqual(stored(copy.parameters),expected);
   assert.equal(copy.parameters.currentChordIndex,index);if(index===255)assert.equal(copy.parameters.currentChord,undefined);
   if(version==='6.6.x'){assert.equal(copy.parameters.shape.value,255);assert.throws(()=>{copy.parameters.shape=255},api.M8ValidationError)}
  }
  const p=target.parameters;p.chords[0][0].enable();assert.deepEqual(stored(p).currentChord,expected.currentChord);assert.equal(stored(p).chords[0].enabledIntervals,0x81);
  p.chords[0][1].value=12;assert.equal(stored(p).currentChord.intervals[0],77);assert.equal(stored(p).currentChord.intervals[1],index===0?12:66);assert.deepEqual(stored(source),expected);
  p.currentChordIndex=0;assert.deepEqual(stored(p).currentChord.intervals,stored(p).chords[0].intervals);
  assert.equal(target.table,table);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
 }
});
test('Hypersynth replacement rejects cross-layout assignment, including without file metadata',()=>{
 for(const [version,other] of [['6.5.x','6.6.x'],['6.6.x','6.5.x']]){
  const original=load(version);const {metadata,type,...options}=original;const authored=fixtureConstruct(api.Hypersynth, options);
  for(const target of [original,authored]){const current=target.parameters;assert.throws(()=>{target.parameters=load(other).parameters},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Hypersynth.parameters');assert.equal(target.parameters,current);target.parameters=current;independent(target.parameters,current)}
 }
});
test('replaced Hypersynth chords retain A/B/C fixture synchronization',()=>{
 const fixture=s=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_CHORD_${s}.m8i`)).parameters;
 const source=fixture('A'),target=load('6.6.x');target.parameters=source;
 target.parameters.currentChord[1].value=0xfd;assert.deepEqual(stored(target.parameters),stored(fixture('B')));
 target.parameters.currentChord[0].enable();assert.deepEqual(stored(target.parameters),stored(fixture('C')));assert.deepEqual(stored(source),stored(fixture('A')));
});
