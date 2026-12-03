'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {mixerStateOf}=require('../dist/src/models');
const {songView}=require('../dist/src/song');
for(const version of ['6.5.x','6.6.x'])test(`${version} Mixer presentation is explicit and internal adapters remain lossless`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
 bytes[0xdb]=255;bytes[0xdc]=255;bytes[0xe2]=90;
 const song=api.readSong(bytes),m=song.mixer,a=m.inputs.analog;
 for(const owner of [m,a,m.inputs.usb]){
  assert.equal('display' in owner,false);
  assert.throws(()=>{owner.display={}},TypeError);
 }
 assert.equal(a.volume,255);assert.equal(api.display.hex(a.volume),'FF');
 assert.equal(a.dualMonoSendsVisible,false);assert.equal(a.dualMonoSends.delay,90);
 assert.throws(()=>{a.dualMonoSendsVisible=true},TypeError);
 const retained=a.dualMonoSends;
 for(const level of [0,254,null,1,null]){
  a.dualMonoVolume=level;assert.equal(a.dualMonoSendsVisible,level!==null);
  assert.equal(a.dualMonoSends,retained);assert.equal(retained.delay,90);
  const state=mixerStateOf(m).inputs.analogDualMono;
  assert.equal(state.display.sendsVisible,level!==null);
  assert.equal(state.display.volume,level===null?'--':api.display.hex(level));
  assert.deepEqual(state.display.sends,level===null?null:{modFx:'00',delay:'5A',reverb:'00'});
 }
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer]){
  assert.equal(copy.inputs.analog.dualMonoSendsVisible,false);
  assert.equal(copy.inputs.analog.volume,255);assert.equal(copy.inputs.analog.dualMonoSends.delay,90);
  copy.inputs.analog.dualMonoVolume=0;assert.equal(copy.inputs.analog.dualMonoSendsVisible,true);
  copy.inputs.analog.dualMonoSends.delay=1;assert.equal(a.dualMonoSends.delay,90);
 }
 const parsed=songView(api.parseM8(bytes)).mixer,state=mixerStateOf(m);
 assert.deepEqual(state.display,parsed.display);assert.deepEqual(state.inputs.analogDualMono.display,parsed.inputs.analogDualMono.display);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);

});
