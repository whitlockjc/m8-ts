'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const options=()=>({note:255,instrument:null,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
test('PhraseRow setters validate known choices and leave rejected edits atomic',()=>{
 const row=new api.PhraseRow(options());
 for(let code=0;code<256;code++){
  const before=row.note;
  if(api.PhraseRow.resolveNote(code)===null || api.PhraseRow.resolveNote(code).known){row.note=code;assert.deepEqual(row.note,api.PhraseRow.resolveNote(code));}
  else {assert.throws(()=>{row.note=code},api.M8ValidationError);assert.deepEqual(row.note,before);}
 }
 const snapshot=row.note;row.note=api.PhraseRow.resolveNote('F-3').value;assert.equal(row.note.label,'F-3');assert.equal(snapshot,null);
 assert.throws(()=>{row.note.label='BAD'},TypeError);
 for(const field of ['instrument','volume']){for(let n=0;n<128;n++){row[field]=n;assert.equal(row[field],n);}row[field]=null;assert.equal(row[field],null);}
 for(const [field,values] of [['note',[undefined,'F-3',{},row.note,-1,256,0.5,NaN,Infinity]],['instrument',[128,254,255,undefined,'0',{},-1,0.5,NaN]],['volume',[128,254,255,undefined,'0',{},-1,0.5,NaN]]])for(const value of values){
  const before=JSON.stringify(row);assert.throws(()=>{row[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`PhraseRow.${field}`);assert.equal(JSON.stringify(row),before);
 }
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Phrase edits preserve unrelated stored outliers and independent copies`,()=>{
 const b=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);b[0xaee]=129;b[0xaef]=254;b[0xaf0]=254;
 const song=api.readSong(b),row=song.phrases[0].rows[0];
 for(const field of ['note','instrument','volume']){
  const copy=row.clone();copy[field]=0;
  for(const other of ['note','instrument','volume'].filter(k=>k!==field))assert.deepEqual(copy[other],row[other]);
 }
 fxs(row)[0].command=254;fxs(row)[0].value=77;
 for(const copy of [row.clone(),new api.PhraseRow(row),song.phrases[0].clone().rows[0],song.clone().phrases[0].rows[0]]){
  assert.equal((copy.note?.value ?? null),129);assert.equal(copy.note.known,false);assert.equal(copy.volume,254);assert.equal(copy.instrument,254);
  copy.note=0;copy.instrument=null;copy.volume=null;fxs(copy)[0].value=0;
  assert.equal((row.note?.value ?? null),129);assert.equal(row.instrument,254);assert.equal(row.volume,254);assert.equal(fxs(row)[0].value,77);
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),b);assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),b);
 assert.throws(()=>{song.phrases[0].rows[0]=row.clone()},TypeError);assert.throws(()=>{delete row.fx3},TypeError);
});
test('instrument edits immediately update local FX resolution without rewriting commands',()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/FX_CTX_A.m8s`)),phrase=song.phrases[0];
 const row=phrase.rows[0],next=phrase.rows[1];
 const original=phrase.resolveFX(0,fxSlot(0));assert.equal(original.status,'resolved');
 next.instrument=null;fxs(next)[0].command=fxs(row)[0].command;
 const bytes=phrase.rows.map(r=>fxs(r).map(f=>[f.command,f.value]));
 row.instrument=null;
 assert.equal(phrase.resolveFX(0,fxSlot(0)).status,'requires_instrument');assert.equal(phrase.resolveFX(1,fxSlot(0)).status,'requires_instrument');
 row.instrument=0;
 assert.deepEqual(phrase.resolveFX(0,fxSlot(0)),original);assert.deepEqual(phrase.resolveFX(1,fxSlot(0)),original);
 row.note=128;row.volume=127;assert.deepEqual(phrase.resolveFX(0,fxSlot(0)),original);
 assert.deepEqual(phrase.rows.map(r=>fxs(r).map(f=>[f.command,f.value])),bytes);
 const clone=song.clone();clone.phrases[0].rows[0].instrument=null;assert.equal(clone.phrases[0].resolveFX(0,fxSlot(0)).status,'requires_instrument');assert.deepEqual(phrase.resolveFX(0,fxSlot(0)),original);
});
