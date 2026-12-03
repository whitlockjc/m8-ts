const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
for(const range of ['6.5.x','6.6.x'])test(`MIDI default fields ${range}`,()=>{
 const f=read('DEFAULT',range),m=songView(f).project.midi;
 for(const s of [m.syncIn,m.syncOut]){assert.equal(s.clock,false);assert.equal(s.transport.id,'off');}
 assert.equal(m.recording.noteChannel,9);assert.equal(m.recording.velocity,true);assert.equal(m.recording.delayKill.id,'none');
 assert.deepEqual(m.controlMapChannel,{known:true,id:'all',label:'ALL',value:17});
 assert.equal(m.songRowCueChannel,11);assert.deepEqual(m.trackInput,Array.from({length:8},(_,i)=>({channel:i+1,instrument:0})));
 assert.equal(m.programChange,true);assert.equal(m.mode.id,'legato');assert.equal(m.raw,f.data.projectSettings.midiSettings);
 assert.equal('controlSurface' in m,false);
});
test('MIDI_SETTING matches every mapped captured field',()=>{
 const f=read('MIDI_SETTING'),bytes=Buffer.from(f.bytes),m=songView(f).project.midi;
 assert.equal(m.syncIn.clock,true);assert.equal(m.syncOut.clock,false);
 for(const s of [m.syncIn,m.syncOut])assert.equal(s.transport.id,'transport_spp');
 assert.equal(m.recording.noteChannel,16);assert.equal(m.recording.velocity,false);assert.equal(m.recording.delayKill.label,'BOTH');
 assert.deepEqual(m.controlMapChannel,{known:true,id:'off',label:'OFF',value:0});assert.equal(m.songRowCueChannel,15);
 assert.deepEqual(m.trackInput,Array.from({length:8},(_,i)=>({channel:9+i,instrument:127-i})));
 assert.equal(m.programChange,false);assert.equal(m.mode.label,'POLY');assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('MIDI unknown codes and snapshot fields remain distinct from raw',()=>{
 const f=read('DEFAULT'),before=songView(f).project.midi,r=f.data.projectSettings.midiSettings,bytes=Buffer.from(f.bytes);
 r.syncSettings.syncInClock=7;r.syncSettings.syncInTransport=254;r.recordVelocity=9;r.recordDelayKill=255;
 r.controlMapChannel=255;r.programChange=8;r.mode=253;r.trackMidiInputChannels[0]=255;r.trackMidiInputInstruments[0]=255;
 const m=songView(f).project.midi;
 assert.deepEqual(m.syncIn.clock,{kind:'unknown',value:7});assert.equal(m.syncIn.transport.known,false);
 assert.deepEqual(m.recording.velocity,{kind:'unknown',value:9});assert.equal(m.recording.delayKill.value,255);
 assert.equal(m.controlMapChannel.known,false);assert.equal(m.controlMapChannel.value,255);
 assert.deepEqual(m.programChange,{kind:'unknown',value:8});assert.equal(m.mode.known,false);
 assert.deepEqual(m.trackInput[0],{channel:255,instrument:255});assert.deepEqual(before.trackInput[0],{channel:1,instrument:0});
 assert.equal(before.syncIn.clock,false);assert.equal(before.controlMapChannel.id,'all');assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('CC mapping channel catalog uses decimal labels between OFF and ALL',()=>{
 const f=read('DEFAULT');
 for(let channel=1;channel<=16;channel++){
  f.data.projectSettings.midiSettings.controlMapChannel=channel;
  const value=songView(f).project.midi.controlMapChannel;
  assert.equal(value.value,channel);assert.equal(value.label,String(channel).padStart(2,'0'));
 }
});
