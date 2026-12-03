'use strict';
const {fxs, fxInputs} = require('./named-fx-helpers.cjs');
const {songView}=require('../dist/src/song');
const {samplerView}=require('../dist/src/sampler');
const {wavsynthView}=require('../dist/src/wavsynth');
const {macrosynthView}=require('../dist/src/macrosynth');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const {parseM8}=require('../dist/src');
const {createPhrase}=require('../dist/src/phrase');
const {createInstrumentTable,createSongTable}=require('../dist/src/table');
const owners=[['sampler','SAM'],['wavsynth','WAV'],['macrosynth','MAC'],['fm_synth','FM'],['hypersynth','HYP'],['external','EXT'],['midi_out','MID']];
const read=(range,name)=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`)));
for(const range of ['6.5.x','6.6.x'])test(`all owners and FX views retain numeric argument bytes (${range})`,()=>{
 for(const [type,prefix] of owners){
  const file=read(range,`${prefix}_DEFAULT`),bytes=Buffer.from(file.bytes);
  for(let value=0;value<256;value++){
   const fx=[0x40,0x83,0x88,0x8c,0x92,0x7f,0xff].map(command=>({command,value}));
   const rawTable={rows:[{transpose:0,volume:255,fx}]};
   const row=instrument=>({note:255,volume:255,instrument,fx});
   const views=[createInstrumentTable(rawTable,{type,schemaVersion:file.schemaVersion},file.data.instrument.body.modulators),createSongTable(rawTable),createPhrase({steps:[row(0),row(255)]},[file.data.instrument],file.schemaVersion),createPhrase({steps:[row(255),row(128)]},[file.data.instrument],file.schemaVersion),createPhrase({steps:[{...row(0),...fxInputs([...fx,{command:0x43,value}])}]},[file.data.instrument],file.schemaVersion)];
   for(const view of views)for(const r of view.rows)for(const slot of fxs(r))assert.equal(slot.value,value);
   assert.equal(fxs(views[0].rows[0])[0].command.label,'DJT');
   assert.equal(fxs(views[0].rows[0])[5].command.known,false);
   assert.equal(fxs(views[0].rows[0])[6].command.label,'---');
   fx[0].value=0;
   for(const view of views)assert.equal(fxs(view.rows[0])[0].value,value);
  }
  assert.deepEqual(Buffer.from(file.bytes),bytes);
 }
});
test('captured instrument tables retain command labels and numeric arguments in embedded views',()=>{
 const song=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/DEFAULT.m8s')));
 for(const [name,view] of [['SAM_TABLE',samplerView],['WAV_TABLE',wavsynthView],['MAC_TABLE',macrosynthView]]){
  const file=read('6.5.x',name),bytes=Buffer.from(file.bytes),instrument=view(file);
  song.data.instruments[0]=file.data.instrument;song.data.tables[0]=file.data.table;
  assert.deepEqual(songView(song).instruments[0].table,instrument.table);
  for(const [i,row] of instrument.table.rows.entries())for(const [j,fx] of fxs(row).entries())assert.equal(fx.value,bytes[0xe5+i*8+3+j*2]);
  assert.deepEqual(Buffer.from(file.bytes),bytes);
 }
});
test('captured DJTD6 remains command DJT plus numeric D6',()=>{
 const file=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/PHRASES.m8s')));
 const fx=fxs(songView(file).phrases[254].rows[13])[2];
 assert.equal(fx.command.label,'DJT');assert.equal(fx.value,0xd6);
});
