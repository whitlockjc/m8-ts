'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
test('MIDI recording validates edits atomically and copies independently',()=>{
 const R=api.MIDIRecordingParameters,options={noteChannel:1,velocity:false,delayKill:0},r=new R(options);options.noteChannel=9;assert.equal(r.noteChannel,1);
 for(const value of [0,16]){r.noteChannel=value;assert.equal(r.noteChannel,value);}
 for(const value of [0,1,2,3]){r.delayKill=value;assert.equal(r.delayKill.value,value);}
 for(const [key,invalid] of [['noteChannel',[17,255]],['delayKill',[4,255]]]){
  for(const value of [...invalid,-1,256,1.5,NaN,Infinity,null,undefined,'OFF',true,{},1n,Symbol()]){
   const before={...r};assert.throws(()=>{r[key]=value},api.M8ValidationError);assert.deepEqual({...r},before);
  }
 }
 r.delayKill=R.resolveDelayKill('BOTH').value;r.enableVelocity();r.enableVelocity();assert.equal(r.velocity,true);
 for(const copy of [r.clone(),new R(r)]){
  copy.disableVelocity();copy.disableVelocity();copy.noteChannel=0;copy.delayKill=0;
  assert.equal(copy.velocity,false);assert.equal(r.velocity,true);assert.equal(r.noteChannel,16);assert.equal(r.delayKill.value,3);
 }
 assert.throws(()=>{r.velocity=false},TypeError);assert.throws(()=>{r.delayKill.label='wrong'},TypeError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} recording outliers survive unrelated edits and independent MIDI/Song copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes);
 const raw=parsed.data.projectSettings.midiSettings;raw.recordNoteChannel=255;raw.recordVelocity=9;raw.recordDelayKill=254;
 const midi=midiSettingsFromValues(songView(parsed).project.midi);
 const base=api.readSong(bytes),{scale,key,metadata:_sourceMetadata,...rest}=base,song=new api.Song({...rest,key:key.value,midiSettings:midi},{schemaVersion:base.schema.version}),r=song.midiSettings.recording;
 assert.equal(r.noteChannel,255);assert.equal(r.velocity.value,9);assert.equal(r.delayKill.value,254);assert.equal(r.delayKill.known,false);
 assert.throws(()=>{r.velocity.value=0},TypeError);
 for(const copy of [r.clone(),new api.MIDIRecordingParameters(r),song.midiSettings.clone().recording,new api.MIDISettings(song.midiSettings).recording,song.clone().midiSettings.recording]){
  assert.deepEqual(copy,r);assert.notEqual(copy,r);assert.notEqual(copy.velocity,r.velocity);
  assert.throws(()=>{copy.noteChannel=255},api.M8ValidationError);assert.throws(()=>{copy.delayKill=254},api.M8ValidationError);assert.deepEqual(copy,r);
  copy.enableVelocity();assert.equal(copy.velocity,true);assert.equal(copy.noteChannel,255);assert.equal(copy.delayKill.value,254);
  copy.disableVelocity();assert.equal(copy.velocity,false);
  copy.noteChannel=1;assert.equal(copy.delayKill.value,254);copy.delayKill=2;
  assert.equal(r.noteChannel,255);assert.equal(r.velocity.value,9);assert.equal(r.delayKill.value,254);
 }
 r.noteChannel=0;assert.equal(r.velocity.value,9);assert.equal(r.delayKill.value,254);
 r.delayKill=0;assert.equal(r.velocity.value,9);
 song.midiSettings.recording=r;assert.notEqual(song.midiSettings.recording,r);assert.deepEqual(song.midiSettings.recording,r);
 song.midiSettings.recording.disableVelocity();const clone=song.clone();assert.equal(clone.midiSettings.recording.velocity,false);
 assert.equal(clone.metadata.source,undefined);
 assert.deepEqual(Buffer.from(base.clone().metadata.source.bytes),bytes);
});
