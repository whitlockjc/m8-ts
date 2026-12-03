'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song'),{midiSettingsFromValues}=require('../dist/src/models');
test('MIDI sync validates transport, keeps clock independent and clones independently',()=>{
 const Sync=api.MIDISyncParameters,options={clock:false,transport:0},s=new Sync(options);options.clock=true;assert.equal(s.clock,false);
 for(const value of [0,1,2]){s.transport=value;assert.equal(s.transport.value,value);assert.equal(s.clock,false);}
 s.transport=Sync.resolveTransport('TRANSPORT').value;assert.equal(s.transport.value,1);
 for(const value of [-1,3,255,256,1.5,NaN,Infinity,null,undefined,'OFF',true,{},1n,Symbol(),Sync.resolveTransport(0)]){
  const before=s.transport;assert.throws(()=>{s.transport=value},api.M8ValidationError);assert.equal(s.transport,before);assert.equal(s.clock,false);
 }
 s.enableClock();s.enableClock();assert.equal(s.clock,true);assert.equal(s.transport.value,1);
 for(const copy of [s.clone(),new Sync(s)]){assert.notEqual(copy,s);copy.disableClock();copy.disableClock();copy.transport=0;assert.equal(copy.clock,false);assert.equal(s.clock,true);assert.equal(s.transport.value,1);}
 assert.throws(()=>{s.clock=false},TypeError);assert.throws(()=>{s.transport.label='wrong'},TypeError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} unknown sync controls survive independent MIDI/Song copies and selective edits`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),parsed=api.parseM8(bytes);
 const raw=parsed.data.projectSettings.midiSettings.syncSettings;
 raw.syncInClock=7;raw.syncInTransport=254;raw.syncOutClock=8;raw.syncOutTransport=255;
 const midi=midiSettingsFromValues(songView(parsed).project.midi);
 const base=api.readSong(bytes),{scale,key,metadata:_sourceMetadata,...rest}=base,song=new api.Song({...rest,key:key.value,midiSettings:midi},{schemaVersion:base.schema.version});
 for(const direction of ['syncIn','syncOut']){
  const s=song.midiSettings[direction],clock=s.clock,transport=s.transport;
  assert.equal(transport.known,false);assert.throws(()=>{clock.value=0},TypeError);
  for(const copy of [s.clone(),new api.MIDISyncParameters(s),song.midiSettings.clone()[direction],new api.MIDISettings(song.midiSettings)[direction],song.clone().midiSettings[direction]]){
   assert.deepEqual(copy,s);assert.notEqual(copy,s);assert.notEqual(copy.clock,clock);
   assert.throws(()=>{copy.transport=255},api.M8ValidationError);assert.deepEqual(copy.transport,transport);
   copy.enableClock();assert.equal(copy.clock,true);assert.deepEqual(copy.transport,transport);
   copy.disableClock();assert.equal(copy.clock,false);assert.deepEqual(copy.transport,transport);
   copy.transport=2;assert.equal(copy.transport.value,2);assert.deepEqual(s.clock,clock);assert.equal(s.transport,transport);
  }
  s.transport=0;assert.equal(s.clock,clock);
  song.midiSettings[direction]=s;assert.notEqual(song.midiSettings[direction],s);assert.deepEqual(song.midiSettings[direction],s);
 }
 song.midiSettings.syncIn.enableClock();assert.equal(song.midiSettings.syncOut.clock.value,8);
 const clone=song.clone();assert.equal(clone.midiSettings.syncIn.clock,true);assert.equal(clone.midiSettings.syncOut.clock.value,8);
 assert.equal(clone.metadata.source,undefined);
 assert.deepEqual(Buffer.from(base.clone().metadata.source.bytes),bytes);
});
