'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} OTT replacement independently copies controls and rejects invalid assignments atomically`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;
 m.inputs.analog.dualMonoVolume=null;m.inputs.analog.dualMonoSends.delay=90;
 const keys=['mix','tracks','inputs','sends','limiter','djFilter','eq','softClip'],before=keys.map(k=>m[k]);
 const source=new api.MixerOTTParameters({amount:255,time:0,color:128}),prior=m.ott;
 m.ott=source;const installed=m.ott;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 assert.equal(api.display.hex(m.ott.amount),'FF');
 source.amount=0;source.time=1;source.color=2;prior.amount=3;
 assert.deepEqual({...installed},{amount:255,time:0,color:128});
 installed.time=4;assert.equal(source.time,1);
 m.ott=installed;assert.notEqual(m.ott,installed);assert.deepEqual(m.ott,installed);
 for(const value of [null,undefined,{},[],true,1,'ott',{amount:0,time:0,color:0},m.limiter,Object.create(api.MixerOTTParameters.prototype)]){
  const current=m.ott;assert.throws(()=>{m.ott=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Mixer.ott');assert.equal(m.ott,current);
 }
 keys.forEach((k,i)=>assert.equal(m[k],before[i]));assert.equal(m.inputs.analog.dualMonoSends.delay,90);assert.equal(m.inputs.analog.dualMonoSendsVisible,false);
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer,fixtureConstruct(api.Song, song).mixer]){
  assert.notEqual(copy.ott,m.ott);assert.deepEqual(copy.ott,m.ott);
  copy.ott.amount=0;copy.ott.time=255;copy.ott.color=255;
  assert.deepEqual({...m.ott},{amount:255,time:4,color:128});
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
