'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fxs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const read=(name='MIDI_REPL_A',version='6.6.x')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
const inst=name=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${name}.m8i`));
const mapping=m=>m&&{channel:m.channel.value,control:m.control.value,range:m.range,destination:m.destination};
test('TYPE and same-type replacement reproduce captured mapping removals',()=>{
 for(const name of ['MIDI_REPL_B','MIDI_REPL_C']){
  const song=read(),expected=read(name),before=song.instruments.slice(),slots=song.midiMappings.slice(),source=song.metadata.source.bytes;
  const supplied=name==='MIDI_REPL_C'?inst('WAV_PARAMS'):expected.instruments[0];
  const next=song.setInstrument(0,instrumentForSong(song, supplied));
  assert.equal(song.instruments[0],next);assert.notEqual(next,supplied);assert.equal(next.type,expected.instruments[0].type);
  assert.deepEqual(song.midiMappings.map(mapping),expected.midiMappings.map(mapping));
  for(let i=1;i<128;i++)assert.equal(song.instruments[i],before[i]);
  for(let i=3;i<128;i++)assert.equal(song.midiMappings[i],slots[i]);
  assert.ok(slots[0]);assert.equal(before[0].type,'wavsynth');assert.deepEqual(song.metadata.source.bytes,source);
  assert.equal(next.eqIndex,supplied.eqIndex); // No implicit M8 file-import EQ reset.
 }
});
test('installed instrument, table and modulators are independent and correctly owned',()=>{
 const song=read(),supplied=inst('WAV_PARAMS'),oldTables=song.tables,next=song.setInstrument(0,instrumentForSong(song, supplied));
 assert.equal(next.table.instrument,next);assert.equal(next.getModulator(0).instrument,next);
 assert.notEqual(next.table,supplied.table);assert.equal(song.tables[0],next.table);assert.equal(song.tables[0].instrument,next);
 assert.deepEqual(song.tables[0].rows,next.table.rows);
 next.parameters.size=12;assert.notEqual(supplied.parameters.size,12);
 next.table.rows[0].transpose=123;assert.notEqual(supplied.table.rows[0].transpose,123);assert.equal(song.tables[0].rows[0].transpose,123);
 next.getModulator(0).amount=99;assert.notEqual(supplied.getModulator(0).amount,99);
 for(let i=1;i<256;i++)assert.equal(song.tables[i],oldTables[i]);
 assert.throws(()=>song.instruments.push(next),TypeError);assert.throws(()=>{song.instruments[0]=supplied},TypeError);
 assert.throws(()=>{song.tables[0]=supplied.table},TypeError);
 const copy=song.clone();assert.equal(copy.instruments[0].parameters.size,12);assert.equal(copy.instruments[0].getModulator(0).instrument,copy.instruments[0]);
 copy.instruments[0].parameters.size=13;assert.equal(next.parameters.size,12);assert.equal(copy.midiMappings[0],null);
});
test('invalid replacements are atomic and same-instance replacements still clear mappings',()=>{
 const song=read(),instruments=song.instruments,tables=song.tables,mappings=song.midiMappings;
 for(const index of [-1,128,0.5,NaN,Infinity,'0',null,undefined])assert.throws(()=>song.setInstrument(index,instruments[0]),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{type:'wavsynth'},Object.create(api.Wavsynth.prototype)])assert.throws(()=>song.setInstrument(0,value),api.M8ValidationError);
 assert.equal(song.instruments,instruments);assert.equal(song.tables,tables);assert.equal(song.midiMappings,mappings);
 const previous=instruments[0],next=song.setInstrument(0,previous);assert.notEqual(next,previous);assert.equal(instruments[0],next);assert.deepEqual(song.midiMappings.slice(0,3),[null,null,null]);
});
test('nonzero slot, None and unknown targeted parameters obey replacement contract',()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_REPL_A.m8s`);
 // Unknown parameter aimed at slot 01, plus unknown group aimed at same index.
 Buffer.from([1,10,5,1,254,255,0]).copy(bytes,0x1a5fe+6*7);
 Buffer.from([1,11,254,1,253,255,0]).copy(bytes,0x1a5fe+7*7);
 const song=api.readSong(bytes),old=song.midiMappings.slice(),table=song.tables[1];
 assert.ok(song.clone().midiMappings[6]);song.setInstrument(1,instrumentForSong(song, fixtureConstruct(api.None, {name:'EMPTY'})));
 assert.equal(song.midiMappings[3],null);assert.equal(song.midiMappings[6],null);assert.deepEqual(song.tables[1].rows,table.rows);assert.equal(song.tables[1].instrument,undefined);
 for(const i of [0,1,2,4,5,7])assert.equal(song.midiMappings[i],old[i]);
 assert.ok(song.clone().midiMappings[7]);assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
 song.setInstrument(1,instrumentForSong(song, inst('WAV_PARAMS')));assert.equal(song.midiMappings[3],null);assert.equal(song.midiMappings[6],null);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} Phrase context follows replacement and Song clones remain independent`,()=>{
 const song=read('DEFAULT',version),phrase=song.phrases[0],row=phrase.rows[0];row.instrument=0;fxs(row)[0].command=0x80;
 song.setInstrument(0,instrumentForSong(song, inst('WAV_PARAMS')));const before=phrase.resolveFX(0,fxSlot(0));assert.equal(before.status,'resolved');
 const copy=song.clone();song.setInstrument(0,instrumentForSong(song, fixtureConstruct(api.None, {name:'EMPTY'})));
 assert.equal(phrase.resolveFX(0,fxSlot(0)).status,'requires_instrument');assert.deepEqual(copy.phrases[0].resolveFX(0,fxSlot(0)),before);
 assert.equal(fxs(row)[0].command,0x80);assert.equal(song.instruments.length,128);
});
