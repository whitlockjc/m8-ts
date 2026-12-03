'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
for(const version of ['6.5.x','6.6.x'])test(`${version} sync replacement validates atomically, copies and preserves unknown controls`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),midi=song.midiSettings;
 const parsed=api.parseM8(bytes),raw=parsed.data.projectSettings.midiSettings.syncSettings;
 raw.syncInClock=7;raw.syncInTransport=254;raw.syncOutClock=8;raw.syncOutTransport=255;
 const source=midiSettingsFromValues(songView(parsed).project.midi);
 const mappings=song.midiMappings,recording=midi.recording,input=midi.input,channel=midi.controlMapChannel,cue=midi.songRowCueChannel;
 for(const direction of ['syncIn','syncOut']){
  const other=direction==='syncIn'?'syncOut':'syncIn',otherBefore=midi[other],prior=midi[direction],incoming=source[direction];
  midi[direction]=incoming;const installed=midi[direction];
  assert.notEqual(installed,incoming);assert.notEqual(installed,prior);assert.deepEqual(installed,incoming);
  assert.notEqual(installed.clock,incoming.clock);assert.notEqual(installed.transport,incoming.transport);
  prior.enableClock();incoming.disableClock();incoming.transport=0;
  assert.equal(installed.clock.value,direction==='syncIn'?7:8);assert.equal(installed.transport.value,direction==='syncIn'?254:255);
  assert.throws(()=>{installed.transport=255},api.M8ValidationError);
  midi[direction]=installed;assert.notEqual(midi[direction],installed);assert.deepEqual(midi[direction],installed);
  for(const value of [null,undefined,{},[],true,1,'sync',{clock:true,transport:0},midi.recording,Object.create(api.MIDISyncParameters.prototype)]){
   const before=midi[direction];assert.throws(()=>{midi[direction]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`MIDISettings.${direction}`);assert.equal(midi[direction],before);
  }
  assert.equal(midi[other],otherBefore);
 }
 for(const copy of [midi.clone(),new api.MIDISettings(midi),song.clone().midiSettings]){
  for(const direction of ['syncIn','syncOut']){
   assert.deepEqual(copy[direction],midi[direction]);assert.notEqual(copy[direction],midi[direction]);
   copy[direction].enableClock();assert.equal(midi[direction].clock.kind,'unknown');
  }
 }
 assert.equal(midi.recording,recording);assert.equal(midi.input,input);assert.equal(midi.controlMapChannel,channel);assert.equal(midi.songRowCueChannel,cue);assert.equal(song.midiMappings,mappings);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
