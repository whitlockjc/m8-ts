'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
for(const version of ['6.5.x','6.6.x'])test(`${version} recording replacement copies independently and rejects invalid inputs atomically`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),midi=song.midiSettings;
 const old=midi.recording,source=new api.MIDIRecordingParameters({noteChannel:16,velocity:true,delayKill:3});
 const keys=['syncIn','syncOut','input','controlMapChannel','songRowCueChannel'],before=keys.map(k=>midi[k]);
 const mapping=song.setMIDIMapping(0,{channel:1,control:1,range:{minimum:0,maximum:255},destination:{group:25,index:128,parameter:0}}),mappings=song.midiMappings;
 midi.recording=source;const installed=midi.recording;
 assert.notEqual(installed,source);assert.notEqual(installed,old);assert.deepEqual(installed,source);
 source.noteChannel=0;source.disableVelocity();source.delayKill=0;old.noteChannel=1;
 assert.equal(installed.noteChannel,16);assert.equal(installed.velocity,true);assert.equal(installed.delayKill.value,3);
 installed.noteChannel=2;assert.equal(source.noteChannel,0);
 midi.recording=installed;assert.notEqual(midi.recording,installed);assert.deepEqual(midi.recording,installed);
 for(const value of [null,undefined,{},[],false,1,'recording',{noteChannel:1,velocity:true,delayKill:0},midi.syncIn,Object.create(api.MIDIRecordingParameters.prototype)]){
  const current=midi.recording;assert.throws(()=>{midi.recording=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='MIDISettings.recording');assert.equal(midi.recording,current);
 }
 keys.forEach((k,i)=>assert.equal(midi[k],before[i]));assert.equal(song.midiMappings,mappings);assert.equal(mappings[0],mapping);
 mapping.destination={group:25,index:129,parameter:0};assert.equal(mappings[0].destination.index,129);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} recording replacement and copies preserve stored outliers`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes);
 const raw=parsed.data.projectSettings.midiSettings;raw.recordNoteChannel=255;raw.recordVelocity=9;raw.recordDelayKill=254;
 const source=midiSettingsFromValues(songView(parsed).project.midi).recording,song=api.readSong(bytes);
 song.midiSettings.recording=source;
 for(const copy of [song.midiSettings.recording,song.midiSettings.clone().recording,new api.MIDISettings(song.midiSettings).recording,song.clone().midiSettings.recording,fixtureConstruct(api.Song, song).midiSettings.recording]){
  assert.notEqual(copy,source);assert.deepEqual(copy,source);assert.notEqual(copy.velocity,source.velocity);assert.notEqual(copy.delayKill,source.delayKill);
  assert.throws(()=>{copy.noteChannel=255},api.M8ValidationError);assert.throws(()=>{copy.delayKill=254},api.M8ValidationError);
 }
 const clone=song.clone();clone.midiSettings.recording.enableVelocity();clone.midiSettings.recording.noteChannel=1;clone.midiSettings.recording.delayKill=0;
 assert.equal(song.midiSettings.recording.noteChannel,255);assert.equal(song.midiSettings.recording.velocity.value,9);assert.equal(song.midiSettings.recording.delayKill.value,254);
 source.disableVelocity();assert.equal(song.midiSettings.recording.velocity.value,9);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
