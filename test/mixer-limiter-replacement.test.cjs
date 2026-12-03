'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} Limiter replacement independently copies controls and rejects invalid assignments atomically`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;
 m.inputs.analog.dualMonoVolume=null;m.inputs.analog.dualMonoSends.delay=90;
 const keys=['mix','tracks','inputs','sends','djFilter','ott','eq','softClip'],before=keys.map(k=>m[k]);
 const source=new api.MixerLimiterParameters({amount:255,attack:0,release:128}),prior=m.limiter;
 m.limiter=source;const installed=m.limiter;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 assert.equal(api.display.hex(m.limiter.amount),'FF');
 source.amount=0;source.attack=1;source.release=2;prior.amount=3;
 assert.deepEqual({...installed},{amount:255,attack:0,release:128});
 installed.attack=4;assert.equal(source.attack,1);
 m.limiter=installed;assert.notEqual(m.limiter,installed);assert.deepEqual(m.limiter,installed);
 for(const value of [null,undefined,{},[],true,1,'limiter',{amount:0,attack:0,release:0},m.sends,Object.create(api.MixerLimiterParameters.prototype)]){
  const current=m.limiter;assert.throws(()=>{m.limiter=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Mixer.limiter');assert.equal(m.limiter,current);
 }
 keys.forEach((k,i)=>assert.equal(m[k],before[i]));assert.equal(m.inputs.analog.dualMonoSends.delay,90);assert.equal(m.inputs.analog.dualMonoSendsVisible,false);
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer,fixtureConstruct(api.Song, song).mixer]){
  assert.notEqual(copy.limiter,m.limiter);assert.deepEqual(copy.limiter,m.limiter);
  copy.limiter.amount=0;copy.limiter.attack=255;copy.limiter.release=255;
  assert.deepEqual({...m.limiter},{amount:255,attack:4,release:128});
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
