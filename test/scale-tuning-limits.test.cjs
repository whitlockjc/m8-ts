'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {scaleStateOf}=require('../dist/src/models');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
test('Scale tuning authoring enforces hundredth-Hz limits atomically',()=>{
 const scale=new api.Scale();
 // Every allowed hundredth avoids accidental floating-point validation gaps.
 for(let hundredths=42000;hundredths<=46000;hundredths++){
  const tune=hundredths/100;
  assert.equal(new api.Scale({tune}).tune,tune);
  scale.tune=tune;assert.equal(scale.tune,tune);
 }
 for(const tune of [419.99,460.01,-100,0,440.001,451.111,NaN,Infinity,-Infinity,null,undefined,'440',true,1n,Symbol('bad')]){
  if(tune!==undefined)assert.throws(()=>new api.Scale({tune}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Scale.tune'&&e.expected.includes('0.01'));
  const before=JSON.stringify(scale);assert.throws(()=>{scale.tune=tune},api.M8ValidationError);assert.equal(JSON.stringify(scale),before);
 }
 assert.equal(new api.Scale({tune:undefined}).tune,440);
});
for(const range of ['6.5.x','6.6.x'])for(const kind of ['scale','song']){
 test(`${range} ${kind} tuning reads and copies preserve stored outliers and float precision`,()=>{
  const path=kind==='scale'?`scales/${range==='6.5.x'?'CHROMATIC_DEFAULT':'CHROMATIC'}.m8n`:'songs/DEFAULT.m8s';
  for(const offset of [-21,21,0.123456,1e-20]){
   const bytes=fs.readFileSync(`${root}/fixtures/${range}/${path}`);
   bytes.writeFloatLE(offset,kind==='scale'?0x38:0x1aaa8);
   const stored=bytes.readFloatLE(kind==='scale'?0x38:0x1aaa8);
   const document=kind==='scale'?api.readScale(bytes):api.readSong(bytes);
   const original=kind==='scale'?document:document.scales[0];
   assert.equal(scaleStateOf(original).tuningOffsetHz,stored);
   const copies=[original.clone(),new api.Scale(original)];
   if(kind==='song')for(const copy of [document.clone(),fixtureConstruct(api.Song, document)])copies.push(copy.scales[0]);
   for(const copy of copies){
    assert.equal(scaleStateOf(copy).tuningOffsetHz,stored);
    copy.name='RENAMED';copy.intervals[0].disable();copy.intervals[1].offset=0.25;
    assert.equal(scaleStateOf(copy).tuningOffsetHz,stored);
    if(offset!==1e-20)assert.throws(()=>{copy.tune=copy.tune},api.M8ValidationError);
    copy.tune=451.11;assert.equal(copy.tune,451.11);
    assert.equal(scaleStateOf(original).tuningOffsetHz,stored);
   }
   assert.deepEqual(Buffer.from(document.clone().metadata.source.bytes),bytes);
  }
 });
}

test('Scale exposes TUNE without legacy aliases or public storage offset',()=>{
 const scale=new api.Scale({tune:442});
 assert.equal(scale.tune,442);assert.equal(scale.tuneDisplay,'442.00');
 for(const key of ['tuningHz','tuningHzDisplay','tuningOffsetHz']){
  assert.equal(key in scale,false);assert.equal(Object.keys(scale).includes(key),false);
  assert.throws(()=>{scale[key]=2},TypeError);
  assert.throws(()=>new api.Scale({[key]:2}),api.M8ValidationError);
 }
 assert.throws(()=>{scale.tuneDisplay='bad'},TypeError);
});
