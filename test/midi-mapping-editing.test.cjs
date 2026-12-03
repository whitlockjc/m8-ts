'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name='MIDI_ALL')=>api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/${name}.m8s`));
const bad=fn=>assert.throws(fn,api.M8ValidationError);
test('mapping edits validate known channel/control choices and preserve slot identity',()=>{
 const song=read(),m=song.midiMappings[0],destination=m.destination;
 for(const channel of [1,16,17]){m.channel=channel;assert.equal(m.channel.value,channel);}
 for(const value of [0,18,255,-1,256,1.5,NaN,Infinity,'AL',null,{},true]){bad(()=>{m.channel=value});assert.equal(m.channel.value,17);}
 for(const control of [0,127,128,129]){m.control=control;assert.equal(m.control.value,control);}
 for(const value of [130,255,-1,256,1.5,NaN,Infinity,'T:X',null,{},true]){bad(()=>{m.control=value});assert.equal(m.control.value,129);}
 assert.equal(song.midiMappings[0],m);assert.deepEqual(m.destination,destination);
});
test('mapping ranges are atomic detached pairs with reversed and equal endpoints',()=>{
 const m=read().midiMappings[0];
 for(const range of [{minimum:0,maximum:255},{minimum:255,maximum:0},{minimum:64,maximum:64}]){m.range=range;assert.deepEqual(m.range,range);range.minimum=12;assert.notEqual(m.range.minimum,12);}
 const before=m.range;
 for(const range of [null,[],{}, {minimum:0}, {minimum:0,maximum:1,extra:1}])bad(()=>{m.range=range});
 for(const key of ['minimum','maximum'])for(const value of [-1,256,0.5,NaN,Infinity,'0',null,undefined])bad(()=>{m.range={minimum:0,maximum:255,[key]:value}});
 assert.equal(m.range,before);assert.throws(()=>{m.range.minimum=1},TypeError);
 m.range={minimum:1,maximum:2};assert.deepEqual(before,{minimum:64,maximum:64});
});
test('editing unknown mappings preserves unrelated stored bytes in both schemas and copies',()=>{
 for(const version of ['6.5.x','6.6.x']){
  const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),original=Buffer.from(bytes);
  Buffer.from([254,253,252,251,250,255,0]).copy(bytes,0x1a5fe);
  const source=Buffer.from(bytes),song=api.readSong(bytes),m=song.midiMappings[0],destination=m.destination;
  const copy=m.clone();m.channel=1;assert.equal(m.control.value,253);assert.deepEqual(m.destination,destination);
  m.control=128;m.range={minimum:2,maximum:3};assert.deepEqual(m.destination,destination);
  assert.equal(copy.channel.value,254);assert.equal(copy.control.value,253);assert.deepEqual(copy.range,{minimum:255,maximum:0});
  const cloned=song.clone();cloned.midiMappings[0].range={minimum:4,maximum:5};assert.deepEqual(m.range,{minimum:2,maximum:3});assert.deepEqual(cloned.midiMappings[0].destination,destination);
  assert.deepEqual(bytes,source);assert.notDeepEqual(bytes,original);
 }
});
test('mapping edits retain live owner context and Song clones use their own context',()=>{
 const song=read('MIDI_SAM_B'),m=song.midiMappings.find(m=>m?.destination.parameter.value===2);
 m.channel=17;m.control=129;m.range={minimum:255,maximum:0};
 const standalone=m.clone(),copy=song.clone(),owned=copy.midiMappings.find(m=>m?.destination.parameter.value===2);
 song.instruments[0].parameters.playMode=12;
 assert.equal(m.destination.parameter.label,'BPM');assert.equal(standalone.destination.parameter.label,'BPM');assert.equal(owned.destination.parameter.label,'STEPS');
 standalone.channel=2;owned.control=1;assert.equal(m.channel.value,17);assert.equal(m.control.value,129);
});
test('destination assignment is copied, atomic and checks installed duplicates',()=>{
 const song=read(),m=song.midiMappings[0],slots=song.midiMappings;
 const controls=[m.channel,m.control,m.range],d={group:5,index:0,parameter:10};
 m.destination=d;d.parameter=255;assert.equal(m.destination.parameter.value,10);
 m.destination={group:5,index:0,parameter:10};
 song.setMIDIMapping(1,{channel:1,control:1,range:{minimum:0,maximum:255},destination:{group:5,index:0,parameter:9}});
 const before=m.destination;
 for(const destination of [null,[],{}, {group:5,index:0}, {group:5,index:0,parameter:10,extra:1},
  {group:255,index:0,parameter:9},{group:5,index:128,parameter:9},{group:5,index:1,parameter:9},
  {group:13,index:1,parameter:0},{group:11,index:1,parameter:0},{group:25,index:132,parameter:0},
  {group:5,index:0,parameter:255},{group:5,index:0,parameter:9}]){
  bad(()=>{m.destination=destination});assert.deepEqual(m.destination,before);
 }
 for(const key of ['group','index','parameter'])for(const value of [-1,256,0.5,NaN,Infinity,'5',null,undefined]){
  bad(()=>{m.destination={group:5,index:0,parameter:10,[key]:value}});assert.deepEqual(m.destination,before);
 }
 assert.deepEqual([m.channel,m.control,m.range],controls);assert.equal(m.range,controls[2]);
 assert.equal(song.midiMappings,slots);assert.equal(slots[0],m);
 const detached=m.clone();bad(()=>{detached.destination={group:5,index:0,parameter:10}});
 song.clearMIDIMapping(1);detached.destination={group:5,index:0,parameter:9};
 assert.equal(m.destination.parameter.value,10);assert.equal(song.midiMappings[1],null);
});
test('destination edits preserve stored control outliers across both schemas and cloning',()=>{
 for(const version of ['6.5.x','6.6.x']){
  const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
  Buffer.from([254,253,252,251,250,255,0]).copy(bytes,0x1a5fe);
  const song=api.readSong(bytes),m=song.midiMappings[0],copy=m.clone(),range=m.range;
  m.destination={group:25,index:128,parameter:0};
  assert.equal(m.destination.group.value,25);assert.equal(m.destination.parameter.known,true);
  assert.equal(m.channel.value,254);assert.equal(m.control.value,253);assert.equal(m.range,range);
  assert.equal(copy.destination.group.value,252);
  const clone=song.clone();assert.deepEqual(clone.midiMappings[0].destination,m.destination);
  clone.midiMappings[0].destination={group:25,index:129,parameter:0};assert.equal(m.destination.index,128);
  assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
 }
});
test('assigned destinations use current owner context and Song clones resolve independently',()=>{
 const song=read('MIDI_SAM_B'),m=song.midiMappings.find(m=>m?.destination.parameter.value===2);
 m.destination={group:5,index:0,parameter:2};assert.equal(m.destination.parameter.label,'STEPS');
 const clone=song.clone(),cm=clone.midiMappings.find(m=>m?.destination.parameter.value===2);
 song.instruments[0].parameters.playMode=12;
 m.destination={group:5,index:0,parameter:2};assert.equal(m.destination.parameter.label,'BPM');
 assert.equal(cm.destination.parameter.label,'STEPS');
});
