'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const options=group=>({channel:1,control:1,range:{minimum:0,maximum:255},destination:{group,index:0,parameter:0}});
const invalidOwner=run=>assert.throws(run,error=>{
 assert.ok(error instanceof api.M8ValidationError);
 assert.equal(error.code,'INVALID_VALUE');
 assert.equal(error.context,'MIDIMapping');
 assert.deepEqual(error.path,['song']);
 return true;
});
test('all mapping groups reject forged owners before accessing their state',()=>{
 const forged=Object.create(api.Song.prototype);
 for(const key of ['instruments','midiMappings','resolveMIDIMappingParameter'])
  Object.defineProperty(forged,key,{get(){throw Error('owner getter must not run');}});
 for(const group of [5,13,11,25]) for(const owner of [forged,{},null,undefined])
  invalidOwner(()=>new api.MIDIMapping(options(group),owner));
});
test('owner descendants and proxies reject; constructed Song subclasses work',()=>{
 class MySong extends api.Song {}
 const song=new MySong({}, {schemaVersion:'6.6.2'});
 for(const owner of [Object.create(song),new Proxy(song,{})])
  invalidOwner(()=>new api.MIDIMapping(options(13),owner));
 const mapping=new api.MIDIMapping(options(13),song);
 assert.equal(mapping.destination.label,'M00:MIX VOL');
 assert.notEqual(mapping.clone(),mapping);
 song.setMIDIMapping(0,options(13));
 assert.equal(song.midiMappings[0].destination.label,'M00:MIX VOL');
});
for(const range of ['6.5.x','6.6.x']) test(`${range} mapping hydration, Song copying and cloning retain bytes and ownership`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/${range==='6.5.x'?'MIDI_MAPPING':'MIDI_WAV_A'}.m8s`);
 const song=api.readSong(bytes);
 const copies=[song.clone(),new api.Song(song,{schemaVersion:song.schema.version})];
 for(const copy of copies) {
  assert.deepEqual(Buffer.from(api.writeSong(copy)),bytes);
  const index=copy.midiMappings.findIndex(m=>m!==null);
  assert.ok(index>=0);
  const mapping=copy.midiMappings[index];
  assert.notEqual(mapping,song.midiMappings[index]);
  // Reassigning its own destination must exclude itself from duplicate checks.
  const d=mapping.destination;
  if(d.group.known && d.parameter.known) mapping.destination={group:d.group.value,index:d.index,parameter:d.parameter.value};
  assert.deepEqual(Buffer.from(api.writeSong(song)),bytes);
 }
});
