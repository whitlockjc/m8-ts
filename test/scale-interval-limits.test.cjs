'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const {scaleStateOf}=require('../dist/src/models');
test('Scale interval constructors and setters enforce manual limits atomically',()=>{
 const interval=new api.ScaleInterval();
 for(const offset of [-24,-23.99,-0.01,0,0.01,23.99,24]){
  assert.equal(new api.ScaleInterval({offset}).offset,offset);interval.offset=offset;assert.equal(interval.offset,offset);
 }
 for(const offset of [-24.01,24.01,-327.68,327.67,0.001,NaN,Infinity,-Infinity,null,'1',true,1n,Symbol('bad')]){
  assert.throws(()=>new api.ScaleInterval({offset}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='ScaleInterval.offset');
  const before=JSON.stringify(interval);assert.throws(()=>{interval.offset=offset},api.M8ValidationError);assert.equal(JSON.stringify(interval),before);
 }
 const intervals=Array.from({length:12},()=>({}));intervals[5]={offset:24.01};
 assert.throws(()=>new api.Scale({intervals}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Scale.intervals[5].offset');
});
const storedOffsets=[-32768,-2401,2401,32767];
function patch(bytes,start){
 bytes.writeUInt16LE(0xfa55,start);for(let i=0;i<4;i++)bytes.writeInt16LE(storedOffsets[i],start+2+i*2);
}
function check(original){
 const before=scaleStateOf(original);
 for(const copy of [original.clone(),new api.Scale(original),new api.Scale({intervals:original.intervals})]){
  for(let i=0;i<4;i++){
   const interval=copy.intervals[i];assert.equal(interval.offset,storedOffsets[i]/100);assert.equal(scaleStateOf(copy).intervals[i].offsetHundredths,storedOffsets[i]);
   for(const other of [interval.clone(),new api.ScaleInterval(interval)])assert.equal(other.offset,storedOffsets[i]/100);
   interval.disable();interval.enable();interval.disable();assert.equal(interval.offset,storedOffsets[i]/100);assert.equal(scaleStateOf(copy).intervals[i].offsetHundredths,storedOffsets[i]);
   assert.throws(()=>{interval.offset=storedOffsets[i]/100},api.M8ValidationError);
   interval.offset=24;assert.equal(interval.offset,24);
  }
 }
 assert.deepEqual(scaleStateOf(original),before);
}
for(const range of ['6.5.x','6.6.x']){
 test(`${range} standalone Scale reads and clones retain out-of-range offsets`,()=>{
  const name=range==='6.5.x'?'CHROMATIC_DEFAULT':'CHROMATIC';
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/scales/${name}.m8n`);patch(bytes,14);
  const scale=api.readScale(bytes);check(scale);
  const clone=scale.clone();assert.equal(scaleStateOf(clone).enabledNotes&0xf000,0xf000);
  clone.name='RENAMED';clone.tune=442;clone.intervals[0].disable();
  assert.equal(scaleStateOf(clone).intervals[0].offsetHundredths,-32768);assert.equal(scaleStateOf(clone).enabledNotes&0xf000,0xf000);
  assert.deepEqual(Buffer.from(clone.metadata.source.bytes),bytes);
 });
 test(`${range} Song hydration and copy construction preserve embedded offsets`,()=>{
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);patch(bytes,14+0x1aa70); // Song layout offset is relative to the 14-byte file header.
  const song=api.readSong(bytes);check(song.scales[0]);
  for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){
   assert.equal(scaleStateOf(copy.scales[0]).intervals[0].offsetHundredths,-32768);
   copy.scales[0].intervals[0].offset=-24;assert.equal(scaleStateOf(song.scales[0]).intervals[0].offsetHundredths,-32768);
  }
  assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 });
}

test('Scale interval exposes semitones and formatting, not storage units',()=>{
 const interval=new api.ScaleInterval({offset:-0.25});
 assert.equal('offsetHundredths' in interval,false);
 assert.equal(Object.keys(interval).includes('offsetHundredths'),false);
 assert.equal(JSON.stringify(interval).includes('offsetHundredths'),false);
 assert.throws(()=>{interval.offsetHundredths=-25},TypeError);
 assert.equal(interval.offset,-0.25);assert.equal(interval.offsetDisplay,'-00.25');
 interval.disable();assert.equal(interval.offsetDisplay,null);assert.equal(interval.offset,-0.25);
 interval.enable();assert.equal(interval.offsetDisplay,'-00.25');
 const scale=new api.Scale({intervals:Array.from({length:12},()=>interval)});
 assert.equal(scaleStateOf(scale).intervals[0].offsetHundredths,-25);
});
