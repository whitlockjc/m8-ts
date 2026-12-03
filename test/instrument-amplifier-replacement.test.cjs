'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(v,p)=>fs.readFileSync(`${root}/fixtures/${v}/instruments/${p}_DEFAULT.m8i`);
for(const version of ['6.5.x','6.6.x'])for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT'])test(`${version} ${prefix} amplifier assignment independently copies and rejects invalid inputs`,()=>{
 const target=api.readInstrument(bytes(version,prefix)),prior=target.amplifier,source=new api.AmplifierParameters({amount:255,limit:8,pan:0});
 const keys=['metadata','parameters','table','modulators','filter','mixer','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.amplifier=source;const installed=target.amplifier;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 source.amount=0;source.limit=0;source.pan=255;prior.amount=1;
 assert.deepEqual([installed.amount,installed.limit.value,installed.pan],[255,8,0]);installed.pan=2;assert.equal(source.pan,255);
 target.amplifier=installed;assert.notEqual(target.amplifier,installed);assert.deepEqual(target.amplifier,installed);
 for(const value of [null,undefined,{},[],true,1,'amp',{amount:0,limit:0,pan:0},target.mixer,Object.create(api.AmplifierParameters.prototype)]){
  const current=target.amplifier;assert.throws(()=>{target.amplifier=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`${target.constructor.name}.amplifier`);assert.equal(target.amplifier,current);
 }
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
 for(const copy of [target.clone(),new target.constructor(target)]){
  assert.notEqual(copy.amplifier,target.amplifier);assert.deepEqual(copy.amplifier,target.amplifier);copy.amplifier.amount=0;assert.equal(target.amplifier.amount,255);
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} stored unknown limiter codes survive replacement and Song cloning`,()=>{
 const raw=bytes(version,'WAV');raw[0x29]=253;const source=api.readInstrument(raw).amplifier;
 assert.equal(source.limit.value,253);assert.equal(source.limit.known,false);
 const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
 const target=song.setInstrument(0,api.readInstrument(bytes(version,'SAM'))),table=target.table,bank=song.tables[0],mappings=song.midiMappings;
 target.amplifier=source;
 for(const copy of [target,target.clone(),fixtureConstruct(api.Sampler, target),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
  assert.notEqual(copy.amplifier,source);assert.deepEqual(copy.amplifier,source);assert.equal(copy.amplifier.limit.value,253);
  assert.throws(()=>{copy.amplifier.limit=253},api.M8ValidationError);
 }
 assert.throws(()=>new api.AmplifierParameters({amount:0,limit:253,pan:0}),api.M8ValidationError);
 const clone=target.clone();clone.amplifier.limit=0;assert.equal(target.amplifier.limit.value,253);
 source.limit=1;assert.equal(target.amplifier.limit.value,253);
 assert.equal(target.table,table);assert.equal(song.tables[0],bank);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
});
test('NONE and MIDI Out keep null read-only amplifiers',()=>{
 const amp=new api.AmplifierParameters({amount:0,limit:0,pan:128});
 for(const instrument of [fixtureConstruct(api.None, {name:'NONE'}),api.readInstrument(bytes('6.5.x','MID'))]){
  assert.equal(instrument.amplifier,null);for(const value of [amp,null,{}])assert.throws(()=>{instrument.amplifier=value},TypeError);assert.equal(instrument.amplifier,null);
 }
});
