'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{grooveSelectorOf}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const bytes=(version,name='DEFAULT')=>fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`);
const load=(version,name)=>api.readSong(bytes(version,name));
for(const version of ['6.5.x','6.6.x'])test(`${version} Groove replacement preserves fixed ownership, selection and other resources`,()=>{
 const song=load(version),input=load('6.6.x','SWING_AFTER').grooves[0];song.groove=31;
 const old=song.grooves.slice(),source=song.metadata.source.bytes;
 const resources=['instruments','scales','midiMappings','tables','phrases','chains','rows','mixer','effects','eqs','midiSettings'];
 const before=resources.map(key=>song[key]);
 const installed=song.setGroove(31,input);
 assert.equal(song.groove,31);assert.equal(song.grooves[31],installed);assert.notEqual(installed,input);
 assert.deepEqual(installed.steps,input.steps);assert.deepEqual(installed.swing,input.swing);
 assert.notEqual(installed.steps,input.steps);assert.notEqual(installed.swing,input.swing);
 assert.equal(grooveSelectorOf(installed),grooveSelectorOf(input));
 for(let i=0;i<31;i++)assert.equal(song.grooves[i],old[i]);assert.equal(old.length,32);assert.notEqual(old[31],installed);
 installed.setStep(0,5);assert.equal(input.steps[0],6);assert.equal(installed.steps[2],8);
 const copy=song.clone();assert.deepEqual(copy.grooves[31].steps,installed.steps);
 copy.grooves[31].setStep(0,7);assert.equal(installed.steps[0],5);
 const nonselected=song.setGroove(0,input);assert.equal(song.groove,31);assert.notEqual(nonselected,installed);
 resources.forEach((key,i)=>assert.equal(song[key],before[i]));assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.grooves[0]=input},TypeError);assert.throws(()=>song.grooves.push(input),TypeError);
 assert.throws(()=>{song.grooves.length=0},TypeError);assert.throws(()=>{song.grooves=[]},TypeError);
});
test('invalid JavaScript indexes and non-Groove inputs reject atomically; same-instance input is copied',()=>{
 const song=load('6.5.x'),input=song.grooves[0],bank=song.grooves;
 for(const index of [-1,32,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])
  assert.throws(()=>song.setGroove(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{steps:input.steps,ppq:24},Object.create(api.Groove.prototype),song.scales[0]])
  assert.throws(()=>song.setGroove(0,value),api.M8ValidationError);
 assert.equal(song.grooves,bank);
 const installed=song.setGroove(0,input);assert.notEqual(installed,input);assert.deepEqual(installed.steps,input.steps);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} replacement preserves unknown PPQ through read, edit and Song clone`,()=>{
 const raw=bytes(version);raw[0x1b6a6]=255;raw[0x1b6c5]=4;
 const source=api.readSong(raw),song=load(version);
 for(const index of [0,31]){
  const input=source.grooves[index],installed=song.setGroove(index,input);
  assert.equal(installed.ppq,undefined);assert.equal(grooveSelectorOf(installed),grooveSelectorOf(input));
  const before=installed.steps;
  assert.throws(()=>installed.setPPQ(24),api.M8ValidationError);assert.equal(installed.steps,before);
  installed.setStep(0,0);installed.setStep(1,null);installed.setStep(2,254);
  for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){
   const g=copy.grooves[index];assert.equal(g.ppq,undefined);assert.equal(grooveSelectorOf(g),grooveSelectorOf(input));
   assert.deepEqual(g.steps,installed.steps);assert.deepEqual(g.swing,installed.swing);
   g.setStep(2,1);assert.equal(installed.steps[2],254);
  }
 }
 assert.deepEqual(Buffer.from(source.metadata.source.bytes),raw);
});
test('existing Groove, PPQ and swing fixtures retain every step and selector on replacement',()=>{
 const song=load('6.6.x');
 for(const [version,names] of [['6.5.x',['GROOVES']],['6.6.x',['PPQ_A','PPQ_B','PPQ_C','PPQ_D','PPQ_E','PPQ_F','SWING_ZERO_A','SWING_ZERO_B','SWING_UNSET','SWING_AFTER','SWING_96','PPQ_DOWN_A','PPQ_DOWN_B','PPQ_UP_A','PPQ_UP_B']]]){
  for(const name of names){const fixture=load(version,name);
   for(let i=0;i<32;i++){
    const g=fixture.grooves[i],copy=song.setGroove(i,g);
    assert.deepEqual(copy.steps,g.steps);assert.deepEqual(copy.swing,g.swing);
    assert.equal(grooveSelectorOf(copy),grooveSelectorOf(g));assert.notEqual(copy,g);
   }
  }
 }
});
