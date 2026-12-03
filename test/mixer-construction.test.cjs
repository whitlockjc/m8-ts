'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {mixerFromValues,mixerStateOf}=require('../dist/src/models');
const read=(range='6.6.x',name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));
const options=m=>({mix:m.mix,tracks:Object.fromEntries(Object.entries(m.tracks).map(([key,track])=>[key,{volume:track.volume}])),sends:{...m.sends},
 inputs:{analog:{volume:m.inputs.analog.volume,dualMonoVolume:m.inputs.analog.dualMonoVolume,sends:{...m.inputs.analog.sends},dualMonoSends:{...m.inputs.analog.dualMonoSends}},usb:{volume:m.inputs.usb.volume,sends:{...m.inputs.usb.sends}}},
 limiter:{...m.limiter},djFilter:{...m.djFilter,type:m.djFilter.type.value},softClip:m.softClip,
 ott:{amount:m.ott.amount,time:m.ott.time,color:m.ott.color},eq:m.eq});
for(const [range,name] of [['6.5.x','DEFAULT'],['6.5.x','MIXER'],['6.6.x','DEFAULT']])test(`${range} ${name} Mixer authoring derives fixture presentation`,()=>{
 const m=read(range,name).mixer, input=options(m),copy=new api.Mixer(input);
 assert.deepEqual(copy,m);assert.notEqual(copy.eq,m.eq);assert.notEqual(copy.eq.lowBand,m.eq.lowBand);
 input.tracks[1].volume=0;input.sends.delay=19;assert.deepEqual(copy,m);
 assert.deepEqual(new api.Mixer(m),m);assert.deepEqual(m.clone(),m);
 const clone=m.clone();clone.eq.lowBand.gain=1;assert.notEqual(clone.eq.lowBand.gain,m.eq.lowBand.gain);
 assert.ok(Object.isFrozen(copy.tracks));assert.ok(Object.isFrozen(copy.inputs));
});
test('disabled dual mono preserves sends while deriving visibility',()=>{
 const input=options(read().mixer);input.inputs.analog.dualMonoVolume=null;input.inputs.analog.dualMonoSends={modFx:17,delay:90,reverb:255};
 const hidden=new api.Mixer(input);assert.equal(hidden.inputs.analog.dualMonoVolume,null);
 assert.equal(hidden.inputs.analog.dualMonoSendsVisible,false);assert.equal(hidden.inputs.analog.dualMonoSends.delay,90);
 assert.deepEqual(hidden.clone(),hidden);input.inputs.analog.dualMonoVolume=0;
 const visible=new api.Mixer(input);assert.equal(api.display.hex(visible.inputs.analog.dualMonoSends.delay),'5A');
 assert.equal(visible.inputs.analog.dualMonoSendsVisible,true);
});
test('Mixer rejects derived records, invalid choices and malformed fixed collections',()=>{
 const base=read().mixer;
 for(const patch of [{display:{}},{softClip:2},{djFilter:{cutoff:0,resonance:0,type:255}},
 {djFilter:{...base.djFilter}},{mix:-1},{mix:256},{mix:NaN},{mix:1.5},
 {tracks:Array(8)},{tracks:{}},{tracks:{...base.tracks,9:{volume:0}}},{trackVolumes:Array(8).fill(0)},
 {ott:{amount:0,time:0,color:0,display:{time:'00',color:'00'}}},
 {inputs:{...options(base).inputs,analog:{...options(base).inputs.analog,display:{}}}}])
  assert.throws(()=>new api.Mixer({...options(base),...patch}),api.M8ValidationError);
 // With the presentation snapshot removed, the remaining own fields are valid options.
 const copy=new api.Mixer({...base});assert.deepEqual(copy,base);assert.notEqual(copy.inputs.analog,base.inputs.analog);
});
test('unknown choices and outlying EQ values survive hydration, Mixer copies and Song copies',()=>{
 const song=read();
 const eq=song.mixer.eq;
 const {eqBandFromValues,eqBandStateOf}=require('../dist/src/models');
 const outlier=eqBandFromValues({...eqBandStateOf(eq.lowBand),frequency:65535});
 const m=mixerFromValues({...mixerStateOf(song.mixer),softClip:{kind:'unknown',value:254},
 djFilter:{...song.mixer.djFilter,type:{known:false,id:undefined,label:undefined,value:255}},
 eq:new api.EQ({lowBand:outlier,midBand:eq.midBand,highBand:eq.highBand})});
 for(const copy of [m,new api.Mixer(m),m.clone()]){
  assert.equal(copy.djFilter.type.value,255);assert.equal(copy.softClip.value,254);assert.equal(copy.eq.lowBand.frequency,65535);
 }
 const {scale,key,metadata:_sourceMetadata,...rest}=song;
 const parent=fixtureConstruct(api.Song, {...rest,key:key.value,mixer:m});
 assert.deepEqual(parent.mixer,m);assert.deepEqual(parent.clone().mixer,m);assert.deepEqual(fixtureConstruct(api.Song, parent).mixer,m);
 assert.throws(()=>new api.Mixer(options(m)),api.M8ValidationError);
 const authored=fixtureConstruct(api.Song, {...rest,key:key.value,mixer:options(song.mixer)});
 assert.deepEqual(authored.mixer,song.mixer);
});

test('Mixer groups are owned parameter classes with independent copies',()=>{
 const original=read().mixer;
 const paths=[['sends','MixerSendsParameters'],['limiter','MixerLimiterParameters'],['djFilter','MixerDJFilterParameters'],['ott','MixerOTTParameters']];
 const supplied={...options(original),sends:original.sends,limiter:original.limiter,djFilter:original.djFilter,ott:original.ott,
 inputs:{analog:original.inputs.analog,usb:original.inputs.usb}};
 for(const result of [new api.Mixer(supplied),original.clone(),new api.Mixer(original)]){
  for(const [key,name] of paths){assert.ok(result[key] instanceof api[name]);assert.notEqual(result[key],original[key]);assert.deepEqual(result[key].clone(),result[key]);}
  for(const key of ['analog','usb']){
   const input=result.inputs[key];assert.ok(input instanceof api[key==='analog'?'AnalogInputParameters':'USBInputParameters']);assert.notEqual(input,original.inputs[key]);
   assert.ok(input.sends instanceof api.MixerSendsParameters);assert.notEqual(input.sends,original.inputs[key].sends);
   assert.deepEqual(new api[key==='analog'?'AnalogInputParameters':'USBInputParameters'](input),input);
  }
 }
});
test('parameter constructors validate options and reject presentation inputs',()=>{
 const cases=[['MixerSendsParameters',{modFx:0,delay:0,reverb:0},'delay'],['MixerLimiterParameters',{amount:0,attack:0,release:0},'attack'],
 ['MixerDJFilterParameters',{type:0,cutoff:0,resonance:0},'resonance'],['MixerOTTParameters',{amount:0,time:0,color:0},'color'],
 ['USBInputParameters',{volume:0,sends:{modFx:0,delay:0,reverb:0}},'volume']];
 for(const [name,options,key] of cases){
  for(const value of [-1,256,1.5,NaN,Infinity,'1',null])assert.throws(()=>new api[name]({...options,[key]:value}),api.M8ValidationError);
  assert.throws(()=>new api[name]({...options,display:{}}),api.M8ValidationError);
  const value=new api[name](options);assert.deepEqual(new api[name](value),value);assert.notEqual(value.clone(),value);
  if(['MixerSendsParameters','USBInputParameters','MixerLimiterParameters','MixerDJFilterParameters','MixerOTTParameters'].includes(name)){value[key]=1;assert.equal(value[key],1);}else assert.throws(()=>{value[key]=1},TypeError);
 }
 const Filter=api.MixerDJFilterParameters;
 assert.equal(Filter.resolveType('LOWPASS:HIGHPASS').value,0);
 assert.equal(Filter.resolveType(255).known,false);
 assert.throws(()=>new Filter({type:255,cutoff:0,resonance:0}),api.M8ValidationError);
 const m=mixerFromValues({...mixerStateOf(read().mixer),djFilter:{type:Filter.resolveType(255),cutoff:0,resonance:0}});
 assert.equal(m.djFilter.clone().type.value,255);assert.equal(new Filter(m.djFilter).type.value,255);
});
test('input classes have distinct authoring contracts',()=>{
 const m=read().mixer;
 assert.throws(()=>new api.AnalogInputParameters(m.inputs.usb),api.M8ValidationError);
 assert.throws(()=>new api.USBInputParameters(m.inputs.analog),api.M8ValidationError);
 assert.equal(api.MixerInputParameters,undefined);
});
