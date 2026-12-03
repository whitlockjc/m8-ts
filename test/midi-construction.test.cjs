'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song');const {midiSettingsFromValues}=require('../dist/src/models');
const read=(range='6.6.x',name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));
const options=m=>({syncIn:{clock:m.syncIn.clock,transport:m.syncIn.transport.value},syncOut:{clock:m.syncOut.clock,transport:m.syncOut.transport.value},
 recording:{noteChannel:m.recording.noteChannel,velocity:m.recording.velocity,delayKill:m.recording.delayKill.value},controlMapChannel:m.controlMapChannel.value,
 songRowCueChannel:m.songRowCueChannel,input:{tracks:Object.fromEntries(Object.entries(m.input.tracks).map(([k,v])=>[k,{...v}])),programChange:m.input.programChange,mode:m.input.mode.value}});
for(const [range,name] of [['6.5.x','DEFAULT'],['6.6.x','DEFAULT'],['6.5.x','MIDI_SETTING']])test(`${range} ${name} owned MIDI settings match existing evidence`,()=>{
 const song=read(range,name),m=song.midiSettings,copy=new api.MIDISettings(options(m));
 assert.deepEqual(copy,m);assert.equal(Array.isArray(copy.input.tracks),false);assert.deepEqual(Object.keys(copy.input.tracks),['1','2','3','4','5','6','7','8']);
 assert.ok(copy.syncIn instanceof api.MIDISyncParameters);assert.ok(copy.recording instanceof api.MIDIRecordingParameters);
 for(let track=1;track<=8;track++){assert.ok(copy.input.tracks[track] instanceof api.MIDITrackInputParameters);assert.notEqual(copy.input.tracks[track],m.input.tracks[track]);}
 assert.deepEqual(copy.clone(),copy);assert.deepEqual(new api.MIDISettings(m),m);
 assert.notEqual(copy.syncIn,copy.syncOut);assert.notEqual(copy.recording,m.recording);
 assert.throws(()=>{copy.input.tracks[1]=copy.input.tracks[2]},TypeError);const edited=copy.clone();edited.input.tracks[1].channel=2;assert.equal(edited.input.tracks[1].channel,2);
 const {scale,key,metadata:_sourceMetadata,...rest}=song;assert.deepEqual(fixtureConstruct(api.Song, {...rest,key:key.value,midiSettings:options(m)}).midiSettings,m);
 assert.deepEqual(song.clone().midiSettings,m);
});
test('MIDI track input rejects array indexing, missing/extra keys and wrong entries',()=>{
 const v=options(read().midiSettings);
 for(const bad of [Object.values(v.input.tracks),{...v.input.tracks,0:v.input.tracks[1]},{...v.input.tracks,9:v.input.tracks[1]},{...v.input.tracks,8:undefined},Object.fromEntries(Object.entries(v.input.tracks).slice(1)),Object.create(v.input.tracks)])
  assert.throws(()=>new api.MIDISettings({...v,input:{...v.input,tracks:bad}}),api.M8ValidationError);
});
test('MIDI authoring validates boundaries and primitive/choice types',()=>{
 const base=options(read().midiSettings);
 for(const n of [0,16]){
  assert.equal(new api.MIDIRecordingParameters({...base.recording,noteChannel:n}).noteChannel,n);
  assert.equal(new api.MIDISettings({...base,songRowCueChannel:n}).songRowCueChannel,n);
  assert.equal(new api.MIDITrackInputParameters({channel:n,instrument:127}).channel,n);
 }
 for(const n of [0,127])assert.equal(new api.MIDITrackInputParameters({channel:0,instrument:n}).instrument,n);
 for(const n of [-1,17,255,0.5,NaN,Infinity,'1',null,undefined]){
  if(n!==undefined)assert.throws(()=>new api.MIDIRecordingParameters({...base.recording,noteChannel:n}),api.M8ValidationError);
  if(n!==undefined)assert.throws(()=>new api.MIDISettings({...base,songRowCueChannel:n}),api.M8ValidationError);
  assert.throws(()=>new api.MIDITrackInputParameters({channel:n,instrument:0}),api.M8ValidationError);
 }
 for(const n of [-1,128,255,0.5,NaN,'0',null])assert.throws(()=>new api.MIDITrackInputParameters({channel:1,instrument:n}),api.M8ValidationError);
 for(const value of [0,1,null,'ON',{kind:'unknown',value:2}]){
  assert.throws(()=>new api.MIDISyncParameters({clock:value,transport:0}),api.M8ValidationError);
  assert.throws(()=>new api.MIDIRecordingParameters({...base.recording,velocity:value}),api.M8ValidationError);
  assert.throws(()=>new api.MIDISettings({...base,input:{...base.input,programChange:value}}),api.M8ValidationError);
 }
 for(const transport of [3,255,'OFF',base.syncIn])assert.throws(()=>new api.MIDISyncParameters({clock:false,transport}),api.M8ValidationError);
 for(const delayKill of [4,255,'BOTH'])assert.throws(()=>new api.MIDIRecordingParameters({...base.recording,delayKill}),api.M8ValidationError);
 for(const controlMapChannel of [18,255,'ALL'])assert.throws(()=>new api.MIDISettings({...base,controlMapChannel}),api.M8ValidationError);
 for(const mode of [3,255,'POLY'])assert.throws(()=>new api.MIDISettings({...base,input:{...base.input,mode}}),api.M8ValidationError);
});
test('fixed MIDI catalogs have static numeric/id/label resolvers',()=>{
 for(const [Class,method,label,id,code] of [[api.MIDISyncParameters,'resolveTransport','TRANSPORT+SPP','transport_spp',2],[api.MIDIRecordingParameters,'resolveDelayKill','BOTH','both',3],[api.MIDISettings,'resolveControlMapChannel','ALL','all',17],[api.MIDIInputParameters,'resolveMode','POLY','poly',2]]){
  for(const input of [label,id,code])assert.equal(Class[method](input).value,code);
  assert.equal(Class[method](255).known,false);assert.throws(()=>Class[method]('bogus'),api.M8ValidationError);
 }
});
test('unknown MIDI values survive component, settings and Song copies',()=>{
 for(const range of ['6.5.x','6.6.x']){
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes),raw=parsed.data.projectSettings.midiSettings;
  raw.syncSettings.syncInClock=7;raw.syncSettings.syncInTransport=254;raw.recordNoteChannel=255;raw.recordVelocity=9;raw.recordDelayKill=255;
  raw.controlMapChannel=255;raw.songRowCueChannel=255;raw.trackMidiInputChannels[0]=255;raw.trackMidiInputInstruments[7]=255;raw.programChange=8;raw.mode=253;
  const m=midiSettingsFromValues(songView(parsed).project.midi);
  for(const copy of [m,m.clone(),new api.MIDISettings(m)]){
   assert.equal(copy.syncIn.clock.value,7);assert.equal(copy.syncIn.transport.value,254);assert.equal(copy.recording.noteChannel,255);
   assert.equal(copy.recording.velocity.value,9);assert.equal(copy.recording.delayKill.value,255);assert.equal(copy.controlMapChannel.value,255);
   assert.equal(copy.songRowCueChannel,255);assert.equal(copy.input.tracks[1].channel,255);assert.equal(copy.input.tracks[8].instrument,255);
   assert.equal(copy.input.programChange.value,8);assert.equal(copy.input.mode.value,253);
  }
  assert.equal(new api.MIDIRecordingParameters(m.recording).noteChannel,255);
  assert.equal(new api.MIDITrackInputParameters(m.input.tracks[8]).instrument,255);
  assert.throws(()=>new api.MIDITrackInputParameters({...m.input.tracks[8]}),api.M8ValidationError);
  assert.throws(()=>new api.MIDISettings(options(m)),api.M8ValidationError);
  const song=api.readSong(bytes),{scale,key,metadata:_sourceMetadata,...rest}=song,parent=fixtureConstruct(api.Song, {...rest,key:key.value,midiSettings:m});
  assert.deepEqual(parent.clone().midiSettings,m);assert.deepEqual(fixtureConstruct(api.Song, parent).midiSettings,m);
 }
});
