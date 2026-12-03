'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {midiSettingsFromValues}=require('../dist/src/models'),{songView}=require('../dist/src/song');
for(const range of ['6.5.x','6.6.x'])test(`${range} MIDI channel edits validate known choices and clone independently`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.midiSettings;
 for(let code=0;code<=17;code++){m.controlMapChannel=code;assert.equal(m.controlMapChannel.value,code);assert.equal(m.controlMapChannel.known,true);}
 for(const code of [0,16]){m.songRowCueChannel=code;assert.equal(m.songRowCueChannel,code);}
 for(const [key,bad] of [['controlMapChannel',18],['songRowCueChannel',17]])for(const value of [bad,-1,255,256,1.5,NaN,Infinity,null,undefined,'OFF',true,{},1n,Symbol()]){
  const before=m[key];assert.throws(()=>{m[key]=value},api.M8ValidationError);assert.equal(m[key],before);
 }
 m.controlMapChannel=api.MIDISettings.resolveControlMapChannel('ALL').value;
 assert.throws(()=>{m.controlMapChannel.label='wrong'},TypeError);
 for(const copy of [m.clone(),new api.MIDISettings(m),song.clone().midiSettings]){
  assert.deepEqual(copy,m);assert.notEqual(copy.input,m.input);copy.controlMapChannel=0;copy.songRowCueChannel=0;
  assert.equal(m.controlMapChannel.value,17);assert.equal(m.songRowCueChannel,16);
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} unknown MIDI channels survive selective edits and all copy paths`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes),raw=parsed.data.projectSettings.midiSettings;
 raw.controlMapChannel=255;raw.songRowCueChannel=254;raw.mode=253;
 const midi=midiSettingsFromValues(songView(parsed).project.midi),base=api.readSong(bytes),{scale,key,metadata:_sourceMetadata,...rest}=base;
 const song=new api.Song({...rest,key:key.value,midiSettings:midi},{schemaVersion:base.schema.version}),m=song.midiSettings;
 m.syncIn.enableClock();assert.equal(m.controlMapChannel.value,255);assert.equal(m.songRowCueChannel,254);
 for(const copy of [m.clone(),new api.MIDISettings(m),song.clone().midiSettings]){
  assert.equal(copy.controlMapChannel.known,false);assert.equal(copy.controlMapChannel.value,255);assert.equal(copy.songRowCueChannel,254);
  assert.throws(()=>{copy.controlMapChannel=255},api.M8ValidationError);assert.throws(()=>{copy.songRowCueChannel=254},api.M8ValidationError);
  copy.controlMapChannel=0;assert.equal(copy.songRowCueChannel,254);copy.songRowCueChannel=16;
  assert.equal(m.controlMapChannel.value,255);assert.equal(m.songRowCueChannel,254);assert.equal(copy.input.mode.value,253);
 }
 m.songRowCueChannel=0;assert.equal(m.controlMapChannel.value,255);
 assert.equal(song.clone().metadata.source,undefined);
 assert.deepEqual(Buffer.from(base.clone().metadata.source.bytes),bytes);
});
