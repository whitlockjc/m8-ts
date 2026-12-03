'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`);
const children=m=>[m.syncIn,m.syncOut,m.recording,m.input,m.input.tracks,...Object.values(m.input.tracks)];
for(const version of ['6.5.x','6.6.x'])test(`${version} midiSettings replacement copies independently and retains MIDI mapping ownership`,()=>{
 const song=api.readSong(bytes(version)),prior=song.midiSettings,source=new api.MIDISettings(prior);
 const mapping=song.setMIDIMapping(0,{channel:1,control:1,range:{minimum:0,maximum:255},destination:{group:25,index:128,parameter:0}});
 const resources=['midiMappings','instruments','mixer','effects','eqs','rows','tables','chains','phrases','grooves','scales','metadata'],before=resources.map(k=>song[k]);
 assert.equal('midi' in song,false);source.syncIn.disableClock();source.controlMapChannel=17;source.songRowCueChannel=16;source.input.tracks[1].instrument=127;
 song.midiSettings=source;const installed=song.midiSettings;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(installed,source);
 children(installed).forEach((c,i)=>assert.notEqual(c,children(source)[i]));
 source.controlMapChannel=1;source.input.tracks[1].instrument=0;prior.songRowCueChannel=1;
 assert.equal(installed.controlMapChannel.value,17);assert.equal(installed.songRowCueChannel,16);assert.equal(installed.input.tracks[1].instrument,127);
 installed.syncIn.enableClock();assert.notEqual(installed.syncIn.clock,source.syncIn.clock);
 song.midiSettings=installed;assert.notEqual(song.midiSettings,installed);assert.deepEqual(song.midiSettings,installed);
 for(const value of [null,undefined,{},[],0,'midi',true,song.mixer,Object.create(api.MIDISettings.prototype)]){
  const current=song.midiSettings;assert.throws(()=>{song.midiSettings=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Song.midiSettings');assert.equal(song.midiSettings,current);
 }
 resources.forEach((k,i)=>assert.equal(song[k],before[i]));assert.equal(song.midiMappings[0],mapping);
 mapping.destination={group:25,index:129,parameter:0};assert.equal(song.midiMappings[0].destination.index,129);
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){
  assert.notEqual(copy.midiSettings,song.midiSettings);assert.deepEqual(copy.midiSettings,song.midiSettings);
  children(copy.midiSettings).forEach((c,i)=>assert.notEqual(c,children(song.midiSettings)[i]));
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} unknown MIDI controls and numeric references survive replacement and cloning`,()=>{
 const rawBytes=bytes(version),parsed=api.parseM8(rawBytes),raw=parsed.data.projectSettings.midiSettings;
 raw.syncSettings.syncInClock=7;raw.syncSettings.syncInTransport=254;raw.syncSettings.syncOutClock=8;raw.syncSettings.syncOutTransport=255;
 raw.recordNoteChannel=255;raw.recordVelocity=9;raw.recordDelayKill=255;raw.controlMapChannel=255;raw.songRowCueChannel=255;
 raw.trackMidiInputChannels[0]=255;raw.trackMidiInputInstruments[7]=255;raw.programChange=8;raw.mode=253;
 const source=midiSettingsFromValues(songView(parsed).project.midi),song=api.readSong(bytes(version==='6.5.x'?'6.6.x':'6.5.x'));
 const original=Buffer.from(song.metadata.source.bytes);song.midiSettings=source;
 for(const m of [song.midiSettings,song.clone().midiSettings,fixtureConstruct(api.Song, song).midiSettings]){
  assert.deepEqual(m,source);assert.equal(m.syncIn.clock.value,7);assert.equal(m.controlMapChannel.value,255);
  assert.equal(m.input.tracks[8].instrument,255);assert.equal(m.recording.noteChannel,255);
  assert.throws(()=>{m.input.tracks[8].instrument=255},api.M8ValidationError);
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),original);
});
