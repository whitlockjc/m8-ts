'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/instruments/MAC_DEFAULT.m8i`);
const options=()=>({shape:0,timbre:255,color:0,degrade:128,redux:254});
for(const version of ['6.5.x','6.6.x'])test(`${version} Macrosynth parameters replacement copies and validates atomically`,()=>{
 const target=api.readInstrument(bytes(version)),prior=target.parameters,source=new api.MacrosynthParameters(options());
 const keys=['metadata','filter','amplifier','mixer','table','modulators','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.parameters=source;const installed=target.parameters;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 source.timbre=9;source.shape=0;prior.redux=0;assert.equal(installed.timbre,255);assert.equal(installed.redux,254);assert.equal(installed.shape.label,'CSAW');
 installed.shape=9;assert.equal(source.shape.value,0);
 target.parameters=installed;assert.notEqual(target.parameters,installed);assert.deepEqual(target.parameters,installed);
 const sampler=api.readInstrument(fs.readFileSync(`${root}/fixtures/${version}/instruments/SAM_DEFAULT.m8i`));
 for(const value of [null,undefined,{},[],true,1,'parameters',options(),sampler.parameters,target.mixer,Object.create(api.MacrosynthParameters.prototype)]){
  const current=target.parameters;assert.throws(()=>{target.parameters=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Macrosynth.parameters');assert.equal(target.parameters,current);
 }
 for(const copy of [target.clone(),fixtureConstruct(api.Macrosynth, target)]){
  assert.notEqual(copy.parameters,target.parameters);assert.deepEqual(copy.parameters,target.parameters);copy.parameters.timbre=7;assert.equal(target.parameters.timbre,255);
 }
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} unknown Macrosynth shape survives replacement and Song copies`,()=>{
 const raw=bytes(version);raw[0x20]=255;const source=api.readInstrument(raw).parameters;
 assert.equal(source.shape.value,255);assert.equal(source.shape.known,false);
 const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
 const target=song.setInstrument(0,api.readInstrument(bytes(version))),mappings=song.midiMappings,table=target.table;
 target.parameters=source;
 for(const copy of [target,target.clone(),fixtureConstruct(api.Macrosynth, target),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
  const p=copy.parameters;assert.notEqual(p,source);assert.deepEqual(p,source);assert.equal(p.shape.value,255);assert.equal(p.shape.label,undefined);
  assert.throws(()=>{p.shape=255},api.M8ValidationError);
 }
 assert.throws(()=>new api.MacrosynthParameters({...options(),shape:255}),api.M8ValidationError);
 source.shape=0;assert.equal(target.parameters.shape.value,255);
 assert.equal(target.table,table);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
});
