'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const bytes=(fw,kind,name)=>fs.readFileSync(`${root}/fixtures/${fw}/${kind}/${name}`);
const exact=(song,expected)=>assert.deepEqual(Buffer.from(api.writeSong(song)),Buffer.from(expected));
for(const fw of ['6.5.x','6.6.x'])for(const format of ['json','yaml'])test(`${fw} ${format} detached Song imports preserve bytes, ownership and provenance boundaries`,()=>{
 const source=api.readSong(bytes(fw,'songs','DEFAULT.m8s'));
 source.setInstrument(0,instrumentForSong(source,api.readInstrument(bytes('6.5.x','instruments','WAV_PARAMS.m8i'))));
 source.phrases[0].rows[0].instrument=0;source.phrases[0].rows[0].fx1.command=0x83;
 const original=api.writeSong(source),text=api.writeSong(source,{format});
 const typed=api.readSong(text,{format}),generic=api.readM8(text,{format});
 const cloned=typed.clone(),copied=new api.Song(typed);
 for(const song of [typed,generic,cloned,copied]) {
  exact(song,original);
  assert.equal(song.metadata.source,undefined);assert.equal(song.metadata.schemaVersion,undefined);
  assert.deepEqual(song.metadata.compatibleFirmware,[]);assert.ok(Object.isFrozen(song.metadata));
  assert.ok(song.instruments.every(i=>i.metadata.source===undefined && i.metadata.schemaVersion===undefined));
  assert.equal(song.instruments[0].table,song.tables[0]);assert.equal(song.tables[0].instrument,song.instruments[0]);
  for(const mod of song.instruments[0].modulators)assert.equal(mod.instrument,song.instruments[0]);
  for(const bank of ['instruments','tables','phrases','chains','eqs','scales','grooves','rows']) {
   assert.ok(Object.isFrozen(song[bank]));assert.notEqual(song[bank],source[bank]);assert.notEqual(song[bank][0],source[bank][0]);
  }
  assert.equal(song.phrases[0].fxCommandDisplay(0,'fx1'),'OSC');
 }
 typed.tables[0].rows[0].transpose=(typed.tables[0].rows[0].transpose+1)%256;
 assert.equal(typed.instruments[0].table.rows[0].transpose,typed.tables[0].rows[0].transpose);
 typed.phrases[0].rows[0].fx1.value=17;
 // Replacement must rebind Phrase context to this Song's live instrument bank.
 typed.setInstrument(0,instrumentForSong(typed,api.readInstrument(bytes('6.5.x','instruments','SAM_PARAMS.m8i'))));
 assert.equal(typed.phrases[0].fxCommandDisplay(0,'fx1'),'PLY');
 for(const song of [source,generic,cloned,copied]){exact(song,original);assert.equal(song.phrases[0].fxCommandDisplay(0,'fx1'),'OSC');}
 const before=api.writeSong(typed),old=typed.tables;
 assert.throws(()=>typed.setTable(0,Object.create(api.Table.prototype)),api.M8ValidationError);
 assert.equal(typed.tables,old);exact(typed,before);
 // Re-reading after edits/failure owns another independent graph and preserves all bytes.
 exact(api.readSong(text,{format}),original);
});
