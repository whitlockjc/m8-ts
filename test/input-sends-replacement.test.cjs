'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} input sends replace independently, including hidden dual mono sends`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
 bytes[0xdb]=255;bytes[0xdc]=255;
 const song=api.readSong(bytes),m=song.mixer,a=m.inputs.analog,u=m.inputs.usb;
 const controls=['mix','tracks','sends','inputs','limiter','djFilter','ott','eq','softClip'],before=controls.map(k=>m[k]);
 const cases=[[a,'sends','AnalogInputParameters.sends'],[a,'dualMonoSends','AnalogInputParameters.dualMonoSends'],[u,'sends','USBInputParameters.sends']];
 for(const [owner,key,path] of cases){
  const neighbors=cases.filter(c=>c[0]!==owner||c[1]!==key),neighborRefs=neighbors.map(([o,k])=>o[k]);
  const source=new api.MixerSendsParameters({modFx:0,delay:128,reverb:255}),old=owner[key],volumes=[a.volume,a.dualMonoVolume,u.volume];
  owner[key]=source;const installed=owner[key];
  assert.notEqual(installed,source);assert.notEqual(installed,old);assert.deepEqual(installed,source);
  source.delay=1;old.reverb=2;assert.equal(installed.delay,128);assert.equal(installed.reverb,255);
  installed.modFx=3;assert.equal(source.modFx,0);
  owner[key]=installed;assert.notEqual(owner[key],installed);assert.deepEqual(owner[key],installed);
  for(const value of [null,undefined,{},[],true,1,'sends',{modFx:0,delay:0,reverb:0},m.limiter,Object.create(api.MixerSendsParameters.prototype)]){
   const current=owner[key];assert.throws(()=>{owner[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===path);assert.equal(owner[key],current);
  }
  assert.deepEqual([a.volume,a.dualMonoVolume,u.volume],volumes);neighbors.forEach(([o,k],i)=>assert.equal(o[k],neighborRefs[i]));
 }
 assert.equal(a.volume,255);assert.equal(a.dualMonoVolume,null);assert.equal(a.dualMonoSendsVisible,false);
 assert.deepEqual(Object.fromEntries(Object.entries(a.sends).map(([k,v])=>[k,api.display.hex(v)])),{modFx:'03',delay:'80',reverb:'FF'});assert.deepEqual(Object.fromEntries(Object.entries(u.sends).map(([k,v])=>[k,api.display.hex(v)])),Object.fromEntries(Object.entries(a.sends).map(([k,v])=>[k,api.display.hex(v)])));
 controls.forEach((k,i)=>assert.equal(m[k],before[i]));
 for(const copy of [a.clone(),new api.AnalogInputParameters(a),m.clone().inputs.analog,new api.Mixer(m).inputs.analog,song.clone().mixer.inputs.analog,fixtureConstruct(api.Song, song).mixer.inputs.analog]){
  assert.equal(copy.volume,255);assert.equal(copy.dualMonoVolume,null);assert.equal(copy.dualMonoSendsVisible,false);
  for(const key of ['sends','dualMonoSends']){assert.notEqual(copy[key],a[key]);assert.deepEqual(copy[key],a[key]);copy[key].delay=4;assert.equal(a[key].delay,128);}
  copy.dualMonoVolume=0;assert.equal(api.display.hex(copy.dualMonoSends.delay),'04');
 }
 for(const copy of [u.clone(),new api.USBInputParameters(u),m.clone().inputs.usb,song.clone().mixer.inputs.usb]){
  assert.notEqual(copy.sends,u.sends);assert.deepEqual(copy.sends,u.sends);copy.sends.delay=4;assert.equal(u.sends.delay,128);
 }
 a.dualMonoVolume=0;assert.equal(api.display.hex(a.dualMonoSends.delay),'80');a.dualMonoVolume=null;assert.equal(a.dualMonoSends.delay,128);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
