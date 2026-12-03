'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{scaleStateOf,scaleFromValues}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const load=version=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${version==='6.5.x'?'SCALES':'SCALE_B'}.m8s`));
const scale=()=>api.readScale(fs.readFileSync(`${root}/fixtures/6.5.x/scales/MODIFIED.m8n`));
for(const version of ['6.5.x','6.6.x'])test(`${version} Scale replacement keeps fixed bank and selection with independent copies`,()=>{
 const song=load(version),input=scale();song.scaleIndex=15;song.key=4;
 const old=song.scales.slice(),source=song.metadata.source.bytes,mappings=song.midiMappings,instruments=song.instruments;
 const installed=song.setScale(15,input);
 assert.equal(song.scale,installed);assert.equal(song.scales[15],installed);assert.notEqual(installed,input);
 assert.equal(song.scaleIndex,15);assert.equal(song.key.value,4);assert.equal(song.scaleNoteDisplay(2),input.noteDisplay(2,4));
 assert.deepEqual(scaleStateOf(installed),scaleStateOf(input));assert.deepEqual(installed.metadata,input.metadata);
 for(let i=0;i<15;i++)assert.equal(song.scales[i],old[i]);assert.equal(old.length,16);assert.notEqual(old[15],installed);
 installed.name='NEW';installed.intervals[0].offset=0.25;assert.notEqual(input.name,'NEW');assert.notEqual(input.intervals[0].offset,0.25);
 assert.equal(song.midiMappings,mappings);assert.equal(song.instruments,instruments);assert.deepEqual(song.metadata.source.bytes,source);
 const copy=song.clone();assert.deepEqual(scaleStateOf(copy.scale),scaleStateOf(installed));copy.scale.intervals[0].offset=0.5;assert.equal(installed.intervals[0].offset,0.25);
 const nonselected=song.setScale(0,input);assert.equal(song.scale,installed);assert.notEqual(nonselected,installed);
 assert.throws(()=>{song.scales[0]=input},TypeError);assert.throws(()=>song.scales.push(input),TypeError);assert.throws(()=>{song.scales.length=0},TypeError);
});
test('invalid JavaScript slot/input rejects atomically, including forged Scale prototypes',()=>{
 const song=load('6.5.x'),input=scale(),bank=song.scales;
 for(const index of [-1,16,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])assert.throws(()=>song.setScale(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{name:'SCALE'},Object.create(api.Scale.prototype),song.instruments[0]])assert.throws(()=>song.setScale(0,value),api.M8ValidationError);
 assert.equal(song.scales,bank);
 const previous=bank[0],installed=song.setScale(0,previous);assert.notEqual(installed,previous);assert.equal(bank[0],installed);assert.deepEqual(scaleStateOf(installed),scaleStateOf(previous));
});
test('stored tuning/interval outliers, precision and unknown mask bits survive installation and Song clones',()=>{
 const base=scaleStateOf(scale());
 const stored={...base,name:null,tuningHz:440+100.123456789,tuningOffsetHz:100.123456789,enabledNotes:base.enabledNotes|0xf000,
  intervals:base.intervals.map((v,i)=>i===0?{...v,offset:100,offsetHundredths:10000}:v)};
 const input=scaleFromValues(stored);
 for(const version of ['6.5.x','6.6.x']){
  const song=load(version),next=song.setScale(0,input);assert.deepEqual(scaleStateOf(next),scaleStateOf(input));
  assert.deepEqual(scaleStateOf(song.clone().scales[0]),scaleStateOf(input));
  assert.throws(()=>{next.tune=540},api.M8ValidationError);assert.throws(()=>{next.intervals[0].offset=100},api.M8ValidationError);
  next.name='EDITED';assert.equal(scaleStateOf(next).tuningOffsetHz,scaleStateOf(input).tuningOffsetHz);assert.equal(scaleStateOf(next).enabledNotes&0xf000,0xf000);
 }
});
