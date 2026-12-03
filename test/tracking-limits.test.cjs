'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const input=()=>({source:0,lowestValue:0,highestValue:127});
test('Tracking endpoint authoring bounds and atomic validation',()=>{
 for(const field of ['lowestValue','highestValue']){
  const p=new api.TrackingParameters(input());
  for(let value=0;value<=127;value++){p[field]=value;assert.equal(p[field],value);assert.equal(new api.TrackingParameters({...input(),[field]:value})[field],value);}
  for(const value of [-1,128,255,256,0.5,NaN,Infinity,-Infinity,'1',null,undefined,true,{},1n,Symbol('bad')]){
   const before=p.clone();assert.throws(()=>{p[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`TrackingParameters.${field}`);assert.deepEqual(p,before);
   if(value!==undefined)assert.throws(()=>new api.TrackingParameters({...input(),[field]:value}),api.M8ValidationError);
  }
 }
 // No ordering constraint was observed; reversed endpoints remain authorable.
 const reversed=new api.TrackingParameters({source:0,lowestValue:127,highestValue:0});assert.equal(reversed.lowestValue,127);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Tracking stored outliers survive reads, edits and copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/instruments/SAM_DEFAULT.m8i`);
 bytes[0x4d]=0x50;bytes[0x4f]=0;bytes[0x50]=128;bytes[0x51]=255;
 const i=api.readInstrument(bytes),m=i.modulators[0],p=m.parameters;
 assert.ok(p instanceof api.TrackingParameters);assert.equal(p.lowestValue,128);assert.equal(p.highestValue,255);
 for(const copy of [p.clone(),new api.TrackingParameters(p),m.clone().parameters,i.clone().modulators[0].parameters,fixtureConstruct(api.Sampler, i).modulators[0].parameters]){
  copy.source=0;assert.equal(copy.lowestValue,128);assert.equal(copy.highestValue,255);
  assert.throws(()=>{copy.lowestValue=128},api.M8ValidationError);copy.lowestValue=127;assert.equal(copy.highestValue,255);
  copy.highestValue=0;assert.equal(p.highestValue,255);
 }
 m.amount=255;i.name='EDIT';assert.equal(p.lowestValue,128);
 // Slot replacement is authoring, so an outlier cannot be installed as new parameters.
 const previous=i.modulators[1];assert.throws(()=>i.setModulator(1,0,128,p),api.M8ValidationError);assert.equal(i.modulators[1],previous);
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes);
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){const cp=copy.instruments[0].modulators[0].parameters;assert.equal(cp.lowestValue,128);assert.equal(cp.highestValue,255);}
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),songBytes);
 assert.deepEqual(i.clone().metadata.source.bytes,new Uint8Array(bytes.subarray(14,229)));
});
