'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
for(const version of ['6.5.x','6.6.x'])test(`${version} input replacement copies fixed tracks and rejects invalid inputs atomically`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes),midi=song.midiSettings;
 const old=midi.input,oldTracks=old.tracks,source=new api.MIDIInputParameters({tracks:Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{channel:i+1,instrument:127-i}])),mode:2,programChange:true});
 const keys=['syncIn','syncOut','recording','controlMapChannel','songRowCueChannel'],before=keys.map(k=>midi[k]);
 const instruments=song.instruments,mappings=song.midiMappings;
 const mapping=song.setMIDIMapping(0,{channel:1,control:1,range:{minimum:0,maximum:255},destination:{group:25,index:128,parameter:0}});
 midi.input=source;const installed=midi.input;
 assert.notEqual(installed,source);assert.notEqual(installed,old);assert.deepEqual(installed,source);assert.notEqual(installed.tracks,source.tracks);
 for(let i=1;i<=8;i++)assert.notEqual(installed.tracks[i],source.tracks[i]);
 source.tracks[1].channel=0;source.tracks[8].instrument=0;source.disableProgramChange();source.mode=0;oldTracks[1].channel=16;
 assert.equal(installed.tracks[1].channel,1);assert.equal(installed.tracks[8].instrument,120);assert.equal(installed.programChange,true);assert.equal(installed.mode.value,2);
 installed.tracks[2].instrument=3;assert.equal(source.tracks[2].instrument,126);
 midi.input=installed;assert.notEqual(midi.input,installed);assert.notEqual(midi.input.tracks,installed.tracks);assert.deepEqual(midi.input,installed);
 assert.equal(midi.input.tracks,midi.input.tracks);assert.deepEqual(Object.keys(midi.input.tracks),['1','2','3','4','5','6','7','8']);
 assert.throws(()=>{midi.input.tracks[9]=installed.tracks[1]},TypeError);assert.throws(()=>{delete midi.input.tracks[1]},TypeError);assert.throws(()=>{midi.input.tracks[1]=installed.tracks[1]},TypeError);
 for(const value of [null,undefined,{},[],false,1,'input',{tracks:source.tracks,mode:0,programChange:false},midi.recording,Object.create(api.MIDIInputParameters.prototype)]){
  const current=midi.input;assert.throws(()=>{midi.input=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='MIDISettings.input');assert.equal(midi.input,current);
 }
 keys.forEach((k,i)=>assert.equal(midi[k],before[i]));assert.equal(song.instruments,instruments);assert.equal(song.midiMappings,mappings);assert.equal(mappings[0],mapping);
 mapping.destination={group:25,index:129,parameter:0};assert.equal(mappings[0].destination.index,129);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} input replacement and copies preserve all stored outliers`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes),raw=parsed.data.projectSettings.midiSettings;
 for(let i=0;i<8;i++){raw.trackMidiInputChannels[i]=255-i;raw.trackMidiInputInstruments[i]=254-i;}
 raw.programChange=8;raw.mode=253;
 const source=midiSettingsFromValues(songView(parsed).project.midi).input,song=api.readSong(bytes);
 song.midiSettings.input=source;
 for(const copy of [song.midiSettings.input,song.midiSettings.clone().input,new api.MIDISettings(song.midiSettings).input,song.clone().midiSettings.input,fixtureConstruct(api.Song, song).midiSettings.input]){
  assert.notEqual(copy,source);assert.deepEqual(copy,source);assert.notEqual(copy.programChange,source.programChange);assert.notEqual(copy.mode,source.mode);assert.notEqual(copy.tracks,source.tracks);
  for(let i=1;i<=8;i++){assert.notEqual(copy.tracks[i],source.tracks[i]);assert.throws(()=>{copy.tracks[i].channel=255},api.M8ValidationError);assert.throws(()=>{copy.tracks[i].instrument=254},api.M8ValidationError);}
  assert.throws(()=>{copy.mode=253},api.M8ValidationError);
 }
 const clone=song.clone();clone.midiSettings.input.enableProgramChange();clone.midiSettings.input.mode=0;clone.midiSettings.input.tracks[1].channel=1;
 assert.equal(song.midiSettings.input.tracks[1].channel,255);assert.equal(song.midiSettings.input.programChange.value,8);assert.equal(song.midiSettings.input.mode.value,253);
 source.disableProgramChange();assert.equal(song.midiSettings.input.programChange.value,8);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
