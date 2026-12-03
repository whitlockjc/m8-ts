'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/instruments/SAM_DEFAULT.m8i`);
const options=()=>({modeAmount:128,playMode:12,slice:128,start:1,loopStart:2,length:255,degrade:3,samplePath:'/Samples/Test.wav'});
for(const version of ['6.5.x','6.6.x'])test(`${version} Sampler parameters replacement copies and validates atomically`,()=>{
 const target=api.readInstrument(bytes(version)),prior=target.parameters,source=new api.SamplerParameters(options());
 const keys=['metadata','filter','amplifier','mixer','table','modulators','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.parameters=source;const installed=target.parameters;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 source.start=9;source.samplePath='other';prior.length=0;assert.equal(installed.start,1);assert.equal(installed.length,255);assert.equal(installed.samplePath,'/Samples/Test.wav');
 assert.equal(installed.modeAmountLabel,'BPM');assert.equal(installed.sliceLabel,'(128)');installed.playMode=9;assert.equal(installed.modeAmountLabel,'STEPS');assert.equal(source.playMode.value,12);
 target.parameters=installed;assert.notEqual(target.parameters,installed);assert.deepEqual(target.parameters,installed);
 for(const value of [null,undefined,{},[],true,1,'parameters',options(),target.mixer,Object.create(api.SamplerParameters.prototype)]){
  const current=target.parameters;assert.throws(()=>{target.parameters=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Sampler.parameters');assert.equal(target.parameters,current);
 }
 for(const copy of [target.clone(),fixtureConstruct(api.Sampler, target)]){
  assert.notEqual(copy.parameters,target.parameters);assert.deepEqual(copy.parameters,target.parameters);copy.parameters.start=7;assert.equal(target.parameters.start,1);
 }
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} Sampler replacement preserves stored outliers through Song copies`,()=>{
 const raw=bytes(version);raw[0x20]=255;raw[0x21]=255;
 const source=api.readInstrument(raw).parameters;
 assert.equal(source.playMode.value,255);assert.equal(source.slice,255);
 const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
 const target=song.setInstrument(0,api.readInstrument(bytes(version))),mappings=song.midiMappings,table=target.table;
 target.parameters=source;
 for(const copy of [target,target.clone(),fixtureConstruct(api.Sampler, target),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
  const p=copy.parameters;assert.notEqual(p,source);assert.equal(p.playMode.value,255);assert.equal(p.slice,255);assert.equal(p.modeAmountLabel,null);assert.equal(p.sliceLabel,null);
  assert.throws(()=>{p.playMode=255},api.M8ValidationError);assert.throws(()=>{p.slice=255},api.M8ValidationError);
 }
 assert.throws(()=>new api.SamplerParameters({...options(),playMode:255}),api.M8ValidationError);
 assert.throws(()=>new api.SamplerParameters({...options(),slice:255}),api.M8ValidationError);
 source.playMode=0;source.slice=0;assert.equal(target.parameters.playMode.value,255);assert.equal(target.parameters.slice,255);
 assert.equal(target.table,table);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
});
