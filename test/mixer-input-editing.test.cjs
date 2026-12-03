'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const sends=()=>({modFx:17,delay:90,reverb:255});
const options=()=>({volume:0,dualMonoVolume:null,sends:sends(),dualMonoSends:sends()});
test('input authoring and edits enforce distinct limits atomically',()=>{
 const a=new api.AnalogInputParameters(options()),u=new api.USBInputParameters({volume:255,sends:sends()});
 for(const level of [0,254]){a.volume=level;a.dualMonoVolume=level;assert.equal(a.dualMonoSendsVisible,true);}
 for(const level of [0,255]){u.volume=level;assert.equal(u.volume,level);}
 const previousVolume=a.dualMonoVolume;a.dualMonoVolume=null;assert.equal(a.dualMonoVolume,null);assert.equal(a.dualMonoSendsVisible,false);assert.equal(a.dualMonoSends.delay,90);assert.equal(previousVolume,254);
 a.dualMonoSends.delay=91;a.dualMonoVolume=0;assert.equal(api.display.hex(a.dualMonoSends.delay),'5B');
 const before=a.clone(),usbBefore=u.clone();
 for(const bad of [-1,256,0.5,NaN,Infinity,undefined,'00',true,1n,Symbol()]){
  for(const key of ['volume','dualMonoVolume']){assert.throws(()=>{a[key]=bad},api.M8ValidationError);if(bad!==undefined)assert.throws(()=>new api.AnalogInputParameters({...options(),[key]:bad}),api.M8ValidationError);}
  assert.throws(()=>{u.volume=bad},api.M8ValidationError);
 }
 for(const key of ['volume','dualMonoVolume'])assert.throws(()=>{a[key]=255},api.M8ValidationError);
 assert.throws(()=>{a.volume=null},api.M8ValidationError);assert.throws(()=>{u.volume=null},api.M8ValidationError);
 assert.deepEqual(a,before);assert.deepEqual(u,usbBefore);
 for(const copy of [a.clone(),new api.AnalogInputParameters(a)]){copy.sends.delay=0;copy.dualMonoSends.delay=0;copy.volume=0;assert.equal(a.volume,254);assert.equal(a.sends.delay,90);assert.equal(a.dualMonoSends.delay,91);}
 const uc=u.clone();uc.volume=0;uc.sends.delay=0;assert.equal(u.volume,255);assert.equal(u.sends.delay,90);
 assert.throws(()=>{a.dualMonoSends=sends()},api.M8ValidationError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} stored analog outlier and dual mono unset survive edits and Song clones`,()=>{
 const b=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 b[0xdb]=255;b[0xdc]=255;b[0xdd]=255;b[0xe2]=90;
 const song=api.readSong(b),a=song.mixer.inputs.analog;
 assert.equal(a.volume,255);assert.equal(a.dualMonoVolume,null);assert.equal(song.mixer.inputs.usb.volume,255);
 a.dualMonoVolume=254;a.sends.delay=17;a.dualMonoVolume=null;
 assert.equal(a.volume,255);assert.equal(a.dualMonoSends.delay,90);
 for(const copy of [a.clone(),new api.AnalogInputParameters(a),song.clone().mixer.inputs.analog]){
  assert.equal(copy.volume,255);assert.equal(copy.dualMonoVolume,null);assert.equal(copy.dualMonoSends.delay,90);
  copy.volume=0;copy.dualMonoSends.delay=0;assert.equal(a.volume,255);assert.equal(a.dualMonoSends.delay,90);
 }
 assert.throws(()=>new api.AnalogInputParameters({volume:a.volume,dualMonoVolume:a.dualMonoVolume,sends:a.sends,dualMonoSends:a.dualMonoSends}),api.M8ValidationError);
 assert.throws(()=>{a.volume=255},api.M8ValidationError);
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),b);
 assert.deepEqual(Object.keys(song.mixer.inputs),['analog','usb']);
 song.mixer.inputs.analog=a;assert.notEqual(song.mixer.inputs.analog,a);assert.deepEqual(song.mixer.inputs.analog,a);
});
