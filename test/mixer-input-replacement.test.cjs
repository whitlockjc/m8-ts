'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} input replacement keeps a stable container and lossless independent children`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer,retained=m.inputs;
 const sourceBytes=Buffer.from(bytes);sourceBytes[0xdb]=255;sourceBytes[0xdc]=255;sourceBytes[0xe2]=90;
 const source=api.readSong(sourceBytes).mixer.inputs;source.usb.volume=0;source.usb.sends.reverb=255;
 const keys=['tracks','sends','mix','limiter','djFilter','ott','eq','softClip'],before=keys.map(k=>m[k]);
 for(const key of ['analog','usb']){
  const other=key==='analog'?'usb':'analog',otherBefore=retained[other],prior=retained[key],incoming=source[key];
  retained[key]=incoming;const installed=retained[key];
  assert.equal(m.inputs,retained);assert.equal(m.inputs[key],installed);assert.notEqual(installed,incoming);assert.notEqual(installed,prior);assert.deepEqual(installed,incoming);
  assert.notEqual(installed.sends,incoming.sends);
  if(key==='analog'){assert.notEqual(installed.dualMonoSends,incoming.dualMonoSends);assert.equal(installed.volume,255);assert.equal(installed.dualMonoVolume,null);assert.equal(installed.dualMonoSendsVisible,false);}
  const level=installed.sends.delay;incoming.sends.delay=(level+1)%256;prior.sends.delay=(level+2)%256;assert.equal(installed.sends.delay,level);
  installed.sends.delay=(level+3)%256;assert.equal(incoming.sends.delay,(level+1)%256);
  retained[key]=installed;assert.notEqual(retained[key],installed);assert.deepEqual(retained[key],installed);assert.equal(retained[other],otherBefore);
  const Class=key==='analog'?api.AnalogInputParameters:api.USBInputParameters;
  for(const value of [null,undefined,{},[],true,1,'input',{...incoming},retained[other],Object.create(Class.prototype)]){
   const current=retained[key];assert.throws(()=>{retained[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`Mixer.inputs.${key}`);assert.equal(retained[key],current);
  }
 }
 assert.deepEqual(Object.keys(retained),['analog','usb']);assert.throws(()=>{delete retained.analog},TypeError);assert.throws(()=>{retained.extra=source.usb},TypeError);assert.throws(()=>{Object.defineProperty(retained,'analog',{value:source.analog})},TypeError);assert.throws(()=>{m.inputs=retained},TypeError);
 keys.forEach((k,i)=>assert.equal(m[k],before[i]));
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer,fixtureConstruct(api.Song, song).mixer]){
  assert.notEqual(copy.inputs,retained);assert.deepEqual(copy.inputs,retained);
  for(const key of ['analog','usb']){assert.notEqual(copy.inputs[key],retained[key]);assert.notEqual(copy.inputs[key].sends,retained[key].sends);}
  assert.equal(copy.inputs.analog.volume,255);assert.equal(copy.inputs.analog.dualMonoSends.delay,90);assert.equal(copy.inputs.analog.dualMonoSendsVisible,false);
  copy.inputs.analog.dualMonoVolume=0;assert.equal(api.display.hex(copy.inputs.analog.dualMonoSends.delay),'5A');copy.inputs.analog.dualMonoSends.delay=0;assert.equal(retained.analog.dualMonoSends.delay,90);
  copy.inputs.usb=source.usb;assert.notEqual(copy.inputs.usb,retained.usb);
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
