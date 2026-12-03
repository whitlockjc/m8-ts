'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const version of ['6.5.x','6.6.x'])test(`${version} Mixer sends replacement copies independently and preserves hidden input sends`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;
 m.inputs.analog.dualMonoVolume=null;m.inputs.analog.dualMonoSends.delay=90;
 m.inputs.usb.volume=0;m.inputs.usb.sends.reverb=91;
 const keys=['tracks','inputs','limiter','djFilter','ott','eq','mix','softClip'],before=keys.map(k=>m[k]);
 const inputs=[m.inputs.analog.sends,m.inputs.analog.dualMonoSends,m.inputs.usb.sends],inputValues=inputs.map(x=>({...x}));
 const source=new api.MixerSendsParameters({modFx:0,delay:128,reverb:255}),prior=m.sends;
 m.sends=source;const installed=m.sends;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 assert.deepEqual(Object.fromEntries(Object.entries(m.sends).map(([k,v])=>[k,api.display.hex(v)])),{modFx:'00',delay:'80',reverb:'FF'});
 source.modFx=1;prior.delay=2;assert.equal(installed.modFx,0);assert.equal(installed.delay,128);
 installed.reverb=254;assert.equal(source.reverb,255);
 m.sends=installed;assert.notEqual(m.sends,installed);assert.deepEqual(m.sends,installed);
 for(const value of [null,undefined,{},[],false,1,'sends',{modFx:0,delay:0,reverb:0},m.limiter,Object.create(api.MixerSendsParameters.prototype)]){
  const current=m.sends;assert.throws(()=>{m.sends=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Mixer.sends');assert.equal(m.sends,current);
 }
 keys.forEach((k,i)=>assert.equal(m[k],before[i]));inputs.forEach((x,i)=>assert.deepEqual({...x},inputValues[i]));
 assert.equal(m.inputs.analog.dualMonoSendsVisible,false);
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer,fixtureConstruct(api.Song, song).mixer]){
  assert.notEqual(copy.sends,m.sends);assert.deepEqual(copy.sends,m.sends);
  assert.equal(copy.inputs.analog.dualMonoSends.delay,90);assert.equal(copy.inputs.analog.dualMonoSendsVisible,false);assert.equal(copy.inputs.usb.sends.reverb,91);
  copy.sends.delay=3;assert.equal(m.sends.delay,128);
  copy.inputs.analog.dualMonoSends.delay=4;assert.equal(m.inputs.analog.dualMonoSends.delay,90);
 }
 m.inputs.analog.dualMonoVolume=0;assert.equal(api.display.hex(m.inputs.analog.dualMonoSends.delay),'5A');
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
