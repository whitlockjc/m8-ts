'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(range='6.6.x',name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));
test('Mixer editing validates boundaries and supports shared hex formatting',()=>{
 const m=load().mixer,tracks=m.tracks;
 m.mix=0;assert.equal(api.display.hex(m.mix),'00');m.mix=255;assert.equal(api.display.hex(m.mix),'FF');
 for(let track=1;track<=8;track++)m.tracks[track].volume=track-1;
 assert.deepEqual(Object.values(m.tracks).map(t=>t.volume),[0,1,2,3,4,5,6,7]);assert.equal(api.display.hex(m.tracks[8].volume),'07');
 m.tracks[8].volume=255;assert.equal(m.tracks[8].volume,255);assert.equal(m.tracks,tracks);
 for(const key of ['modFx','delay','reverb']){m.sends[key]=0;assert.equal(api.display.hex(m.sends[key]),'00');m.sends[key]=255;assert.equal(api.display.hex(m.sends[key]),'FF');}
 assert.equal('display' in m,false);
 assert.throws(()=>{m.tracks[1]=new api.MixerTrack({volume:1})},TypeError);assert.throws(()=>{delete m.tracks[1]},TypeError);assert.throws(()=>{m.tracks[9]={volume:1}},TypeError);
 assert.throws(()=>{m.tracks={}},TypeError);assert.throws(()=>{m.sends={}},api.M8ValidationError);
});
test('invalid Mixer edits are atomic in JavaScript',()=>{
 const m=load().mixer,original=m.clone();
 for(const value of [-1,256,0.5,null,undefined,'00',true,NaN,Infinity,1n,Symbol(),{}]){
  assert.throws(()=>{m.mix=value},api.M8ValidationError);
  assert.throws(()=>{m.tracks[1].volume=value},api.M8ValidationError);
  for(const key of ['modFx','delay','reverb'])assert.throws(()=>{m.sends[key]=value},api.M8ValidationError);
 }
 assert.equal(m.setTrackVolume,undefined);assert.equal(m.trackVolumes,undefined);
 assert.deepEqual(m,original);
});
test('input sends stay editable and independent while hidden',()=>{
 const m=load().mixer,hidden=m.inputs.analog;
 hidden.dualMonoVolume=null;hidden.dualMonoSends.delay=90;
 assert.equal(hidden.dualMonoSendsVisible,false);assert.equal(hidden.dualMonoVolume,null);
 for(const input of [m.inputs.analog,m.inputs.usb]){input.sends.delay=90;assert.equal(api.display.hex(input.sends.delay),'5A');}
 for(const copy of [m.clone(),new api.Mixer(m)]){
  assert.equal(copy.inputs.analog.dualMonoSends.delay,90);assert.equal(copy.inputs.analog.dualMonoSendsVisible,false);
  copy.inputs.analog.dualMonoSends.delay=0;assert.equal(hidden.dualMonoSends.delay,90);
 }
 hidden.dualMonoVolume=0;assert.equal(api.display.hex(hidden.dualMonoSends.delay),'5A');
});
for(const range of ['6.5.x','6.6.x'])test(`${range} edited Song clones preserve unknown Mixer choices and original bytes`,()=>{
 const song=load(range),bytes=song.metadata.source.bytes;
 const {mixerFromValues,mixerStateOf}=require('../dist/src/models');
 const m=mixerFromValues({...mixerStateOf(song.mixer),softClip:{kind:'unknown',value:254},djFilter:{...song.mixer.djFilter,type:{known:false,id:undefined,label:undefined,value:255}}});
 const {key,scale,metadata:_sourceMetadata,...rest}=song;
 const parent=new api.Song({...rest,key:key.value,mixer:m},{schemaVersion:song.schema.version});
 parent.mixer.mix=0;parent.mixer.tracks[1].volume=255;parent.mixer.sends.delay=19;
 const clone=parent.clone();assert.deepEqual(clone.mixer,parent.mixer);
 clone.mixer.mix=255;clone.mixer.tracks[1].volume=0;clone.mixer.sends.delay=20;
 assert.equal(parent.mixer.mix,0);assert.equal(parent.mixer.tracks[1].volume,255);assert.equal(parent.mixer.sends.delay,19);
 assert.equal(clone.mixer.softClip.value,254);assert.equal(clone.mixer.djFilter.type.value,255);
 assert.equal(clone.metadata.source,undefined);assert.equal(parent.metadata.source,undefined);assert.deepEqual(song.clone().metadata.source.bytes,bytes);
});

test('MixerTrack constructor, fixed keys and ownership validate in JavaScript',()=>{
 const original=new api.MixerTrack({volume:128});
 for(const copy of [original.clone(),new api.MixerTrack(original)]){copy.volume=0;assert.equal(original.volume,128);}
 for(const value of [-1,256,0.5,null,'1',true,NaN,Infinity])assert.throws(()=>new api.MixerTrack({volume:value}),api.M8ValidationError);
 const base=load().mixer;
 for(const tracks of [null,[],{},Object.create(base.tracks),{...base.tracks,0:{volume:1}},{...base.tracks,8:0},{...base.tracks,1:{volume:256}},{...base.tracks,[Symbol()]:{volume:0}}]){
  const {display,...fields}=base;
  assert.throws(()=>new api.Mixer({...fields,mix:base.mix,djFilter:{...base.djFilter,type:base.djFilter.type.value},ott:{amount:base.ott.amount,time:base.ott.time,color:base.ott.color},tracks}),api.M8ValidationError);
 }
 assert.deepEqual(Object.keys(base.tracks),['1','2','3','4','5','6','7','8']);
 const copy=base.clone();for(let i=1;i<=8;i++){assert.ok(copy.tracks[i] instanceof api.MixerTrack);assert.notEqual(copy.tracks[i],base.tracks[i]);}
});

test('Mixer uses mix for the stored MIX control, without a volume alias',()=>{
 const m=load().mixer;
 assert.equal('volume' in m,false);
 m.mix=24;assert.equal(api.display.hex(m.mix),'18');
 assert.throws(()=>{m.volume=1},TypeError);
 const {mix,display,...fields}=m;
 assert.throws(()=>new api.Mixer({...fields,volume:mix}),api.M8ValidationError);
});

test('OTT owns amount, time and color with independent editable copies',()=>{
 for(const range of ['6.5.x','6.6.x']){
  const song=load(range),m=song.mixer;
  assert.ok(m.ott instanceof api.MixerOTTParameters);
  assert.equal('ottDetails' in m,false);
  assert.deepEqual([m.ott.amount,m.ott.time,m.ott.color],[0,128,128]);
  const clone=song.clone();assert.notEqual(clone.mixer.ott,m.ott);assert.deepEqual(clone.mixer.ott,m.ott);
  assert.deepEqual(clone.metadata.source.bytes,song.metadata.source.bytes);
  for(const copy of [m.ott.clone(),new api.MixerOTTParameters(m.ott)]){assert.notEqual(copy,m.ott);assert.deepEqual(copy,m.ott);}
  for(const key of ['amount','time','color']){m.ott[key]=0;assert.equal(m.ott[key],0);}
  assert.deepEqual([clone.mixer.ott.amount,clone.mixer.ott.time,clone.mixer.ott.color],[0,128,128]);
  assert.throws(()=>{m.ott={amount:0,time:0,color:0}},api.M8ValidationError);
 }
 const m=load('6.5.x','LIMIT_SCOPE').mixer;
 assert.deepEqual([m.ott.amount,m.ott.time,m.ott.color],[248,247,246]);assert.equal(api.display.hex(m.ott.amount),'F8');
 const options={amount:255,time:0,color:255},ott=new api.MixerOTTParameters(options);options.amount=0;
 assert.equal(ott.amount,255);
 for(const key of ['amount','time','color'])for(const value of [-1,256,1.5,NaN,Infinity,null,'1',true])
  assert.throws(()=>new api.MixerOTTParameters({...options,[key]:value}),api.M8ValidationError);
 assert.equal(new api.MixerOTTParameters({time:128,color:128}).amount,0);
 const {display,...fields}=m;
 const optionsForMixer={...fields,mix:m.mix,djFilter:{...m.djFilter,type:m.djFilter.type.value}};
 assert.throws(()=>new api.Mixer({...optionsForMixer,ott:0}),api.M8ValidationError);
 assert.throws(()=>new api.Mixer({...optionsForMixer,ottDetails:{time:128,color:128}}),api.M8ValidationError);
 const supplied=new api.Mixer({...optionsForMixer,ott});assert.notEqual(supplied.ott,ott);assert.deepEqual(supplied.ott,ott);
});
