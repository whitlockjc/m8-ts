'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(v,p)=>fs.readFileSync(`${root}/fixtures/${v}/instruments/${p}_DEFAULT.m8i`);
for(const version of ['6.5.x','6.6.x'])for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT'])test(`${version} ${prefix} filter replacement owns a destination-aware independent copy`,()=>{
 const target=api.readInstrument(bytes(version,prefix)),prior=target.filter;
 const keys=['metadata','parameters','table','modulators','amplifier','mixer'],before=keys.map(k=>target[k]);
 const source=new api.FilterParameters({type:7,cutoff:255,resonance:128},'wavsynth');
 target.filter=source;const installed=target.filter;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);
 source.cutoff=0;prior.resonance=0;assert.equal(installed.cutoff,255);assert.equal(installed.resonance,128);
 target.filter=installed;assert.notEqual(target.filter,installed);
 for(const value of [null,undefined,{},[],1,target.amplifier,Object.create(api.FilterParameters.prototype)]){
  const current=target.filter;assert.throws(()=>{target.filter=value},api.M8ValidationError);assert.equal(target.filter,current);
 }
 for(const copy of [target.clone(),new target.constructor(target)]){
  assert.notEqual(copy.filter,target.filter);assert.deepEqual(copy.filter,target.filter);copy.filter.cutoff=1;assert.equal(target.filter.cutoff,255);
 }
 const special=new api.FilterParameters({type:8,cutoff:1,resonance:2},'wavsynth'),current=target.filter;
 if(target.type==='wavsynth'){target.filter=special;assert.equal(target.filter.type.value,8)}
 else {assert.throws(()=>{target.filter=special},api.M8ValidationError);assert.equal(target.filter,current);assert.throws(()=>{target.filter.type=8},api.M8ValidationError)}
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
 const raw=bytes(version,prefix);raw[{SAM:0x26,WAV:0x25,MAC:0x25,FM:0x41,HYP:0x2c,EXT:0x2d}[prefix]]=253;const unknown=api.readInstrument(raw).filter;
 target.filter=unknown;assert.equal(target.filter.type.value,253);assert.equal(target.filter.type.known,false);
 assert.throws(()=>{target.filter.type=253},api.M8ValidationError);
 for(const copy of [target.clone(),new target.constructor(target)])assert.equal(copy.filter.type.value,253);
 const other=api.readInstrument(bytes(version,prefix==='SAM'?'MAC':'SAM')),old=other.filter;
 assert.throws(()=>{other.filter=unknown},api.M8ValidationError);assert.equal(other.filter,old);
 const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
 song.setInstrument(0,target);song.instruments[0].filter=unknown;
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){assert.equal(copy.instruments[0].filter.type.value,253);assert.notEqual(copy.instruments[0].filter,song.instruments[0].filter)}
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
});
test('NONE and MIDI Out filters remain read-only null',()=>{
 const source=new api.FilterParameters({type:0,cutoff:0,resonance:0},'sampler');
 for(const target of [fixtureConstruct(api.None, {name:'NONE'}),api.readInstrument(bytes('6.5.x','MID'))]){
  for(const value of [source,null,{}])assert.throws(()=>{target.filter=value},TypeError);
  assert.equal(target.filter,null);
 }
});
