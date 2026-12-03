'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {mixerStateOf:state}=require('../dist/src/models');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`);
const children=m=>[m.tracks,...Object.values(m.tracks),m.sends,m.inputs,m.inputs.analog,m.inputs.analog.sends,m.inputs.analog.dualMonoSends,m.inputs.usb,m.inputs.usb.sends,m.limiter,m.djFilter,m.ott,m.eq,m.eq.lowBand,m.eq.midBand,m.eq.highBand];
for(const version of ['6.5.x','6.6.x'])test(`${version} Mixer replacement independently owns all children and preserves other Song resources`,()=>{
 const song=api.readSong(bytes(version)),prior=song.mixer,source=prior.clone();
 const keys=['effects','midiSettings','instruments','midiMappings','eqs','rows','tables','chains','phrases','grooves','scales','metadata'];
 const before=keys.map(k=>song[k]);source.mix=123;source.tracks[3].volume=45;
 source.inputs.analog.dualMonoVolume=null;source.inputs.analog.dualMonoSends.delay=90;
 source.inputs.usb.volume=0;source.inputs.usb.sends.reverb=91;
 song.mixer=source;const installed=song.mixer;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(state(installed),state(source));
 children(installed).forEach((c,i)=>assert.notEqual(c,children(source)[i]));
 source.mix=124;source.tracks[3].volume=46;source.eq.lowBand.gain=1;
 prior.mix=125;assert.equal(installed.mix,123);assert.equal(installed.tracks[3].volume,45);assert.notEqual(installed.eq.lowBand.gain,1);
 installed.inputs.analog.dualMonoSends.delay=92;assert.equal(source.inputs.analog.dualMonoSends.delay,90);
 assert.equal(installed.inputs.usb.sends.reverb,91);
 song.mixer=installed;assert.notEqual(song.mixer,installed);assert.deepEqual(state(song.mixer),state(installed));
 for(const value of [null,undefined,{},[],1,'mixer',true,song.effects,Object.create(api.Mixer.prototype)]){
  const current=song.mixer;assert.throws(()=>{song.mixer=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Song.mixer');assert.equal(song.mixer,current);
 }
 keys.forEach((k,i)=>assert.equal(song[k],before[i]));
 const copy=song.clone();assert.notEqual(copy.mixer,song.mixer);assert.deepEqual(state(copy.mixer),state(song.mixer));
 children(copy.mixer).forEach((c,i)=>assert.notEqual(c,children(song.mixer)[i]));
 assert.deepEqual(state(fixtureConstruct(api.Song, song).mixer),state(song.mixer));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} cross-layout Mixer replacement preserves unknown values and hidden sends`,()=>{
 const raw=bytes(version);raw[0xdb]=255;raw[0xdc]=255;raw[0xe2]=90;raw[0xe9]=255;raw[0xec]=254;
 raw[0x1b65e]=255;raw.writeUInt16LE(65535,0x1b65f);raw.writeInt16LE(-32768,0x1b661);raw[0x1b663]=255;
 const source=api.readSong(raw).mixer,targetBytes=bytes(version==='6.5.x'?'6.6.x':'6.5.x'),song=api.readSong(targetBytes);
 song.mixer=source;
 for(const mixer of [song.mixer,song.clone().mixer]){
  assert.deepEqual(state(mixer),state(source));assert.equal(mixer.inputs.analog.volume,255);
  assert.equal(mixer.inputs.analog.dualMonoVolume,null);assert.equal(mixer.inputs.analog.dualMonoSends.delay,90);
  assert.equal(mixer.djFilter.type.value,255);assert.deepEqual(mixer.softClip,{kind:'unknown',value:254});
  assert.equal(mixer.eq.lowBand.frequency,65535);assert.equal(mixer.eq.lowBand.gain,-327.68);
  assert.throws(()=>{mixer.inputs.analog.volume=255},api.M8ValidationError);
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),targetBytes);
});
