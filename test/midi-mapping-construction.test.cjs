'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name='MIDI_ALL',range='6.6.x')=>api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));
const options=m=>({channel:m.channel.value,control:m.control.value,range:{...m.range},destination:{group:m.destination.group.value,index:m.destination.index,parameter:m.destination.parameter.value}});
const bad=fn=>assert.throws(fn,api.M8ValidationError);
test('ALL fixture becomes a named channel and retains reversed endpoints',()=>{
 const song=read(),m=song.midiMappings[0];
 assert.ok(m instanceof api.MIDIMapping);assert.equal(m.channel.value,17);assert.equal(m.channel.label,'AL');
 assert.equal(m.control.value,4);assert.equal(m.control.label,'004');assert.deepEqual(m.range,{minimum:255,maximum:0});
 assert.equal(m.destination.label,'I00:CUTOFF');assert.equal(m.destination.parameter.value,9);
 assert.ok(song.midiMappings.slice(1).every(m=>m===null));assert.equal('raw' in m,false);assert.equal('display' in m,false);
 assert.equal(new api.MIDIMapping(options(m),song).destination.label,m.destination.label);
});
test('static resolvers use exact labels, IDs and values',()=>{
 for(const [method,label,id,code] of [['resolveChannel','AL','all',17],['resolveChannel','16','channel_16',16],['resolveControl','004','cc_4',4],['resolveControl','T:X','touch_x',128],['resolveControl','T:Y','touch_y',129],['resolveGroup','I','instrument',5],['resolveEQTarget','MX','mix',128],['resolveEQTarget','0A','eq_0a',10]]) {
  for(const input of [label,id,code])assert.equal(api.MIDIMapping[method](input).value,code);
  bad(()=>api.MIDIMapping[method]('bogus'));assert.equal(api.MIDIMapping[method](255).known,false);
 }
 for(const method of ['resolveChannel','resolveControl','resolveGroup','resolveEQTarget'])for(const v of [-1,256,1.5,NaN,null,{},true])bad(()=>api.MIDIMapping[method](v));
});
test('constructors reject invalid options, context and unsupported destinations in JavaScript',()=>{
 const song=read(),v=options(song.midiMappings[0]);
 for(const channel of [0,18,255,-1,256,1.5,NaN,Infinity,'AL',null,api.MIDIMapping.resolveChannel(1)])bad(()=>new api.MIDIMapping({...v,channel},song));
 for(const channel of [1,16,17])assert.equal(new api.MIDIMapping({...v,channel},song).channel.value,channel);
 for(const control of [0,127,128,129])assert.equal(new api.MIDIMapping({...v,control},song).control.value,control);
 for(const control of [130,255,-1,'004',{},null])bad(()=>new api.MIDIMapping({...v,control},song));
 for(const key of ['minimum','maximum'])for(const value of [-1,256,0.5,NaN,Infinity,'0',null])bad(()=>new api.MIDIMapping({...v,range:{...v.range,[key]:value}},song));
 for(const range of [{minimum:0,maximum:255},{minimum:255,maximum:0},{minimum:64,maximum:64}])assert.deepEqual(new api.MIDIMapping({...v,range},song).range,range);
 for(const destination of [{group:255,index:0,parameter:9},{group:5,index:128,parameter:9},{group:5,index:1,parameter:9},{group:13,index:1,parameter:0},{group:11,index:1,parameter:0},{group:25,index:132,parameter:0},{group:5,index:0,parameter:255}])bad(()=>new api.MIDIMapping({...v,destination},song));
 for(const songLike of [null,{}, {instruments:song.instruments},song.instruments[0]])bad(()=>new api.MIDIMapping(v,songLike));
 for(const extra of [{raw:{}},{display:{}},{V:0}])bad(()=>new api.MIDIMapping({...v,...extra},song));
});
test('fixed slots change atomically and destination duplicates are explicit',()=>{
 const song=read(),original=song.midiMappings[0],v=options(original),slots=song.midiMappings;
 bad(()=>song.setMIDIMapping(1,v));assert.equal(song.midiMappings,slots);
 bad(()=>song.setMIDIMapping(0,{...v,control:255}));assert.equal(song.midiMappings[0],original);
 for(const index of [-1,128,0.5,'0',NaN]){bad(()=>song.setMIDIMapping(index,v));bad(()=>song.clearMIDIMapping(index));}
 song.clearMIDIMapping(0);assert.equal(song.midiMappings[0],null);assert.equal(song.midiMappings,slots);assert.equal(slots[0],null);
 const next=song.setMIDIMapping(127,v);v.range.minimum=0;assert.equal(next.range.minimum,255);assert.equal(song.midiMappings.length,128);
 assert.throws(()=>song.midiMappings.push(null),TypeError);assert.throws(()=>{song.midiMappings[0]=next},TypeError);
 assert.throws(()=>{next.range.minimum=0},TypeError);next.channel=1;assert.equal(next.channel.value,1);assert.throws(()=>{next.destination.parameter.value=0},TypeError);
});
test('Sampler labels follow current play mode and clones bind to the cloned Song',()=>{
 const song=read('MIDI_SAM_B'),m=song.midiMappings.find(m=>m?.destination.parameter.value===2),clone=song.clone(),cm=clone.midiMappings.find(m=>m?.destination.parameter.value===2),mc=m.clone();
 assert.equal(m.destination.parameter.label,'STEPS');assert.equal(m.resolveParameter('STEPS').value,2);
 song.instruments[0].parameters.playMode=12;
 assert.equal(m.destination.parameter.label,'BPM');assert.equal(mc.destination.parameter.label,'BPM');assert.equal(cm.destination.parameter.label,'STEPS');
 assert.equal(m.resolveParameter('BPM').value,2);bad(()=>m.resolveParameter('STEPS'));assert.notEqual(cm,m);assert.notEqual(cm.range,m.range);
 assert.equal(clone.instruments[0].parameters.playMode.value,9);
 const foreign=read();bad(()=>foreign.setMIDIMapping(1,m));assert.equal(foreign.midiMappings[1],null);
});
test('modulator labels follow slot types and unsupported stored parameters stay numeric',()=>{
 const song=read('MIDI_WAV_MDA'),m=song.midiMappings.find(m=>m?.destination.parameter.value===0x32);
 assert.equal(m.destination.parameter.label,'MOD1 ATTACK');
 song.instruments[0].setModulator(0,0,0,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));
 assert.equal(m.destination.parameter.value,0x32);assert.equal(m.destination.parameter.known,false);assert.equal(m.destination.label,undefined);
 assert.equal(m.clone().destination.parameter.value,0x32);assert.equal(song.clone().midiMappings.find(m=>m?.destination.parameter.value===0x32).destination.label,undefined);
 bad(()=>song.setMIDIMapping(0,m));
 assert.equal(song.resolveMIDIMappingParameter(5,0,'MOD1 FREQ').value,0x34);
});
test('static destination groups resolve without an instrument type hint',()=>{
 const song=read('DEFAULT');
 for(const [group,index,label] of [[13,0,'MIX VOL'],[11,0,'REV SIZE'],[25,127,'MID Q'],[25,128,'MID Q'],[25,131,'MID Q']]) {
  const p=song.resolveMIDIMappingParameter(group,index,label);
  assert.ok(p.known);
  const m=new api.MIDIMapping({channel:1,control:128,range:{minimum:64,maximum:64},destination:{group,index,parameter:p.value}},song);
  assert.ok(m.destination.label.endsWith(label));assert.equal(m.resolveParameter(label).value,p.value);
 }
});
test('complete Song options accept numeric mappings and independently copy them',()=>{
 const source=read(),{scale,key,metadata:_sourceMetadata,...rest}=source,v=options(source.midiMappings[0]);
 const song=fixtureConstruct(api.Song, {...rest,key:key.value,midiMappings:[v,...Array(127).fill(null)]});
 assert.equal(song.midiMappings[0].destination.label,'I00:CUTOFF');v.range.maximum=100;assert.equal(song.midiMappings[0].range.maximum,0);
 const dup=[options(source.midiMappings[0]),options(source.midiMappings[0]),...Array(126).fill(null)];bad(()=>fixtureConstruct(api.Song, {...rest,key:key.value,midiMappings:dup}));
});
test('unknown stored mapping codes survive reads and clones for both schema versions',()=>{
 for(const range of ['6.5.x','6.6.x']) {
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
  // Both supported Song layouts place the mapping bank here. Synthetic outliers are not UI evidence.
  Buffer.from([254,253,252,251,250,255,0]).copy(bytes,0x1a5fe);
  const song=api.readSong(bytes);
  for(const copy of [song,song.clone(),fixtureConstruct(api.Song, song)]) {
   const m=copy.midiMappings[0];assert.equal(m.channel.value,254);assert.equal(m.channel.known,false);assert.equal(m.control.value,253);
   assert.equal(m.destination.group.value,252);assert.equal(m.destination.index,251);assert.equal(m.destination.parameter.value,250);assert.equal(m.destination.label,undefined);
   assert.deepEqual(m.clone().range,{minimum:255,maximum:0});assert.equal(m.clone().channel.value,254);
   bad(()=>new api.MIDIMapping(options(m),copy));bad(()=>copy.setMIDIMapping(0,m));
  }
  assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 }
});
