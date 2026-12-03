'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {midiSettingsFromValues}=require('../dist/src/models'),{songView}=require('../dist/src/song');
const tracks=()=>Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{channel:i+1,instrument:0}]));
test('MIDI input validates fixed tracks and editable settings and removes old paths',()=>{
 const options={tracks:tracks(),mode:0,programChange:false},input=new api.MIDIInputParameters(options);options.tracks[1].channel=9;assert.equal(input.tracks[1].channel,1);
 for(const bad of [[],Object.values(tracks()),{...tracks(),0:{channel:0,instrument:0}},{...tracks(),9:{channel:0,instrument:0}},Object.create(tracks()),{...tracks(),8:undefined},{...tracks(),[Symbol()]:0}])assert.throws(()=>new api.MIDIInputParameters({...options,tracks:bad}),api.M8ValidationError);
 for(const [key,max] of [['channel',16],['instrument',127]]){
  for(const value of [0,max]){input.tracks[1][key]=value;assert.equal(input.tracks[1][key],value);}
  for(const value of [-1,max+1,255,1.5,NaN,Infinity,null,undefined,'1',true,{},1n,Symbol()]){
   const before={...input.tracks[1]};assert.throws(()=>{input.tracks[1][key]=value},api.M8ValidationError);assert.deepEqual({...input.tracks[1]},before);
  }
 }
 for(const value of [0,1,2]){input.mode=value;assert.equal(input.mode.value,value);}
 for(const value of [3,255,-1,256,1.5,NaN,Infinity,null,undefined,'POLY',true,{}]){const before=input.mode;assert.throws(()=>{input.mode=value},api.M8ValidationError);assert.equal(input.mode,before);}
 input.mode=api.MIDIInputParameters.resolveMode('POLY').value;
 input.enableProgramChange();input.enableProgramChange();assert.equal(input.programChange,true);
 input.disableProgramChange();input.disableProgramChange();assert.equal(input.programChange,false);
 assert.throws(()=>{input.programChange=true},TypeError);assert.throws(()=>{input.tracks[1]=input.tracks[2]},TypeError);assert.throws(()=>{delete input.tracks[1]},TypeError);assert.throws(()=>{input.tracks[9]=input.tracks[1]},TypeError);assert.throws(()=>{input.tracks=tracks()},TypeError);
 assert.equal(api.MIDISettings.resolveMode,undefined);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} grouped MIDI input preserves outliers and clones independently`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes),raw=parsed.data.projectSettings.midiSettings;
 raw.trackMidiInputChannels[0]=255;raw.trackMidiInputInstruments[7]=254;raw.programChange=8;raw.mode=253;
 const m=midiSettingsFromValues(songView(parsed).project.midi),input=m.input;
 const base=api.readSong(bytes),{scale,key,metadata:_sourceMetadata,...rest}=base,song=new api.Song({...rest,key:key.value,midiSettings:m},{schemaVersion:base.schema.version});
 for(const field of ['trackInput','mode','programChange'])assert.equal(field in m,false);
 for(const copy of [input.clone(),new api.MIDIInputParameters(input),m.clone().input,new api.MIDISettings(m).input,song.clone().midiSettings.input]){
  assert.notEqual(copy,input);assert.deepEqual(copy,input);assert.notEqual(copy.tracks[1],input.tracks[1]);
  assert.throws(()=>{copy.tracks[1].channel=255},api.M8ValidationError);assert.throws(()=>{copy.mode=253},api.M8ValidationError);
  copy.tracks[1].channel=16;assert.equal(copy.mode.value,253);assert.equal(copy.programChange.value,8);assert.equal(copy.tracks[8].instrument,254);
  copy.mode=0;assert.equal(copy.programChange.value,8);copy.enableProgramChange();copy.tracks[8].instrument=127;
  assert.equal(input.tracks[1].channel,255);assert.equal(input.tracks[8].instrument,254);assert.equal(input.mode.value,253);assert.equal(input.programChange.value,8);
 }
 assert.throws(()=>{input.programChange.value=0},TypeError);song.midiSettings.input=input;assert.notEqual(song.midiSettings.input,input);assert.deepEqual(song.midiSettings.input,input);
 assert.equal(song.clone().metadata.source,undefined);
 assert.deepEqual(Buffer.from(base.clone().metadata.source.bytes),bytes);
 const plain={syncIn:m.syncIn,syncOut:m.syncOut,recording:m.recording,controlMapChannel:m.controlMapChannel.value,songRowCueChannel:m.songRowCueChannel,input};
 assert.deepEqual(new api.MIDISettings(plain),m);
 for(const key of ['trackInput','mode','programChange'])assert.throws(()=>new api.MIDISettings({...plain,[key]:0}),api.M8ValidationError);
});
