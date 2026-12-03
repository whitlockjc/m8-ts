'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Y=require('yaml');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=x=>Buffer.from(x);
for(const fw of ['6.5.x','6.6.x'])for(const [kind,folder,ext] of [['Scale','scales','m8n'],['Theme','themes','m8t'],['Instrument','instruments','m8i']])
 for(const name of fs.readdirSync(`${root}/fixtures/${fw}/${folder}`).filter(n=>n.endsWith('.'+ext)))test(`YAML comments lossless with either layout ${fw}/${folder}/${name}`,()=>{
  const source=fs.readFileSync(`${root}/fixtures/${fw}/${folder}/${name}`),value=a['read'+kind](source);
  for(const compact of [false,true]){
   const plain=a['write'+kind](value,{format:'yaml',compact}),commented=a['write'+kind](value,{format:'yaml',compact,comments:true});
   assert.equal(a['write'+kind](value,{format:'yaml',compact,comments:false}),plain);
   assert.deepEqual(Y.parse(commented),Y.parse(plain));
   const read=a['read'+kind](commented,{format:'yaml'});assert.deepEqual(bytes(a['write'+kind](read)),source);assert.deepEqual(bytes(a['write'+kind](read.clone())),source);
  }
 });
for(const [fw,name] of [['6.5.x','DEFAULT'],['6.5.x','MIDI_MAPPING'],['6.6.x','DEFAULT'],['6.6.x','MIDI_SAM_C'],...['MIX','MFX','DEL','REV'].map(x=>['6.6.x','MIDI_EQ_'+x])])test(`Song contextual comments preserve final owners and bytes ${fw}/${name}`,()=>{
 const source=fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`),song=a.readSong(source);
 const expected=JSON.parse(a.writeSong(song,{format:'json'}));
 for(const compact of [false,true]){
  const text=a.writeSong(song,{format:'yaml',compact,comments:true});assert.deepEqual(Y.parse(text),expected);
  assert.match(text,/# Instrument 7F\n/);assert.match(text,/# Row FF\n/);assert.match(text,/# Table FF\n/);assert.match(text,/# Step F\n/);
  assert.deepEqual(bytes(a.writeSong(a.readSong(text,{format:'yaml'}))),source);
 }
 assert.deepEqual(bytes(a.writeSong(song)),source);
});
for(const [kind,make] of [['Scale',()=>new a.Scale()],['Theme',()=>new a.Theme()],['Instrument',()=>new a.Sampler({}, {schemaVersion:'6.0.2'})],['Song',()=>new a.Song({}, {schemaVersion:'6.6.2'})]])test(`${kind} comments option validation, caller getters, semantic-only output`,()=>{
 const value=make(),write=a['write'+kind],read=a['read'+kind];
 const text=write(value,{format:'yaml',compact:true,comments:true,preserveBytes:false});assert.equal(Y.parse(text).preservation,undefined);
 assert.deepEqual(bytes(write(read(text,{format:'yaml'}))),bytes(write(value)));
 for(const options of [{comments:true},{format:'json',comments:true},{format:'json',comments:false},{format:'m8',comments:true},{format:'yaml',comments:null},{format:'yaml',comments:1}])assert.throws(()=>write(value,options),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='options.comments');
 for(const reader of [read,a.readM8])assert.throws(()=>reader(text,{format:'yaml',comments:true}),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='options.comments');
 let calls=0;write(value,{format:'yaml',get comments(){calls++;return true;}});assert.equal(calls,1);
 const cause=new Error('caller comments getter');assert.throws(()=>write(value,{format:'yaml',get comments(){throw cause;}}),e=>e===cause);
});
test('Sampler comments are regenerated after edits, ignored on import, and preserve compact FX',()=>{
 const original=a.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAMB_PARAMS.m8i`));
 const first=a.writeInstrument(original,{format:'yaml',compact:true,comments:true});assert.match(first,/modeAmount: 0xFF # BPM/);
 const imported=a.readInstrument(first.replace('# BPM','# stale user comment'),{format:'yaml'});
 assert.deepEqual(bytes(a.writeInstrument(imported)),bytes(a.writeInstrument(original)));
 imported.parameters.playMode=9;
 const second=a.writeInstrument(imported,{format:'yaml',compact:true,comments:true});assert.match(second,/modeAmount: 0xFF # STEPS/);assert.doesNotMatch(second,/stale user comment|# BPM/);
 const table=a.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`));
 const text=a.writeInstrument(table,{format:'yaml',compact:true,comments:true});assert.match(text,/# Row A\n/);assert.match(text,/fx1: \{ command: 0x80, value: 0x01 \}/);assert.match(text,/# VOL\n/);assert.doesNotMatch(text,/command:.*#/);
});
test('global EQ comments require actual EQ targets and known groups',()=>{
 for(const [name,index,label] of [['MIX',128,'Mixer'],['MFX',129,'ModFX'],['DEL',130,'Delay'],['REV',131,'Reverb']]){
  const song=a.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_EQ_${name}.m8s`));
  const text=a.writeSong(song,{format:'yaml',compact:true,comments:true});assert.match(text,new RegExp(`index: 0x${index.toString(16).toUpperCase()} # ${label} EQ`));
 }
});
