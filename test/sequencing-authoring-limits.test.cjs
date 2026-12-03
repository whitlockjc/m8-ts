'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxInputs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {catalogs}=require('../dist/generated/catalogs');
const note=value=>{const e=catalogs.sequencing_6_5_0_note[value];return {value,known:!!e,id:e?.id,label:e?.label}};
const fx=()=>Array.from({length:3},()=>({command:255,value:0}));
const row=()=>({transpose:0,volume:null,...fxInputs(fx())});
const phrase=()=>({note:0,instrument:null,volume:null,...fxInputs(fx())});
test('verified sequencing authoring bounds and note sentinels',()=>{
 for(let value=0;value<256;value++){
  assert.equal(new api.ChainRow({phrase:null,transpose:value}).transpose,value);
  const r=new api.TableRow({...row(),transpose:value});r.transpose=value;assert.equal(r.transpose,value);
 }
 for(const volume of [0,1,126,127,null]){
  const r=new api.TableRow({...row(),volume});r.volume=volume;
  assert.equal(new api.PhraseRow({...phrase(),volume}).volume,volume);
 }
 for(const volume of [128,254,255,-1,0.5,NaN,Infinity,undefined,'1',true]){
  if(volume===undefined)assert.equal(new api.TableRow({...row(),volume}).volume,null);else assert.throws(()=>new api.TableRow({...row(),volume}),api.M8ValidationError);
  if(volume===undefined)assert.equal(new api.PhraseRow({...phrase(),volume}).volume,null);else assert.throws(()=>new api.PhraseRow({...phrase(),volume}),api.M8ValidationError);
  const r=new api.TableRow(row());assert.throws(()=>{r.volume=volume},api.M8ValidationError);assert.equal(r.volume,null);
 }
 for(const value of [0,127,128,255])assert.equal(new api.PhraseRow({...phrase(),note:value}).note?.value ?? null,value===255?null:value);
 for(const value of [129,254])assert.throws(()=>new api.PhraseRow({...phrase(),note:value}),api.M8ValidationError);
 assert.equal(note(127).label,'G-B');
 assert.throws(()=>new api.Table({rows:Array.from({length:16},()=>({...row(),volume:128}))}),api.M8ValidationError);
 assert.throws(()=>new api.Phrase({rows:Array.from({length:16},()=>({...phrase(),volume:128}))}),api.M8ValidationError);
 assert.throws(()=>new api.Phrase({rows:Array.from({length:16},()=>({...phrase(),note:129}))}),api.M8ValidationError);
 assert.throws(()=>new api.TableRow({...row(),transpose:null}),api.M8ValidationError);
 assert.throws(()=>new api.ChainRow({phrase:null,transpose:null}),api.M8ValidationError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} loaded outliers survive instrument and Song copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0xaee]=129;bytes[0xaef]=254;
 const song=api.readSong(bytes);
 for(const copy of [song,fixtureConstruct(api.Song, song),song.clone()]){
  const r=copy.phrases[0].rows[0];assert.equal((r.note?.value ?? null),129);assert.equal(r.volume,254);
  assert.equal(new api.PhraseRow(r).volume,254);assert.equal(new api.Phrase(copy.phrases[0]).rows[0].note?.value ?? null,129);
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 const ib=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);ib[0xe6]=254;
 const instrument=api.readInstrument(ib);
 for(const i of [instrument,instrument.clone()]){
  const r=i.table.rows[0];assert.equal(r.volume,254);assert.equal(r.clone().volume,254);assert.equal(i.table.clone().rows[0].volume,254);
  r.transpose=255;assert.equal(r.volume,254);assert.throws(()=>{r.volume=254},api.M8ValidationError);
  r.volume=127;assert.equal(r.volume,127);
 }
});
