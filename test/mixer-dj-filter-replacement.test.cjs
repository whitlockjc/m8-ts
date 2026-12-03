'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} DJ filter replacement copies independently and preserves unknown types`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;
 const keys=['mix','tracks','inputs','sends','limiter','ott','eq','softClip'],before=keys.map(k=>m[k]);
 const source=new api.MixerDJFilterParameters({type:2,cutoff:255,resonance:0}),prior=m.djFilter;
 m.djFilter=source;const installed=m.djFilter;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 assert.equal(api.display.hex(m.djFilter.cutoff),'FF');
 source.type=0;source.cutoff=0;source.resonance=1;prior.cutoff=3;
 assert.equal(installed.type.value,2);assert.equal(installed.cutoff,255);assert.equal(installed.resonance,0);
 installed.resonance=4;assert.equal(source.resonance,1);
 m.djFilter=installed;assert.notEqual(m.djFilter,installed);assert.deepEqual(m.djFilter,installed);
 for(const value of [null,undefined,{},[],true,1,'filter',{type:0,cutoff:128,resonance:0},m.limiter,Object.create(api.MixerDJFilterParameters.prototype)]){
  const current=m.djFilter;assert.throws(()=>{m.djFilter=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Mixer.djFilter');assert.equal(m.djFilter,current);
 }
 const raw=Buffer.from(bytes);raw[0xe9]=255;raw[0xe7]=255;raw[0xe8]=128;
 const unknown=api.readSong(raw).mixer.djFilter;m.djFilter=unknown;
 for(const copy of [m.djFilter,m.clone().djFilter,new api.Mixer(m).djFilter,song.clone().mixer.djFilter,fixtureConstruct(api.Song, song).mixer.djFilter]){
  assert.notEqual(copy,unknown);assert.deepEqual(copy,unknown);assert.equal(copy.type.value,255);assert.equal(copy.type.known,false);
  assert.throws(()=>{copy.type=255},api.M8ValidationError);
 }
 assert.throws(()=>new api.MixerDJFilterParameters({type:255,cutoff:0,resonance:0}),api.M8ValidationError);
 const clone=song.clone();clone.mixer.djFilter.type=1;clone.mixer.djFilter.cutoff=0;assert.equal(m.djFilter.type.value,255);assert.equal(m.djFilter.cutoff,255);
 unknown.resonance=0;assert.equal(m.djFilter.resonance,128);
 keys.forEach((k,i)=>assert.equal(m[k],before[i]));assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
