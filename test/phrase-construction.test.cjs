'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const options=()=>({note:255,instrument:null,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
const load=(name,range='6.6.x')=>api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`));
test('numeric note choices derive labels and resolve by code, ID and exact label',()=>{
 for(let value=0;value<256;value++){
  const choice=api.PhraseRow.resolveNote(value);
  if(choice===null){assert.equal(value,255);assert.equal(new api.PhraseRow({...options(),note:value}).note,null);continue;}
  if(choice.known){const row=new api.PhraseRow({...options(),note:value});assert.deepEqual(row.note,choice);assert.deepEqual(api.PhraseRow.resolveNote(choice.id),choice);assert.deepEqual(api.PhraseRow.resolveNote(choice.label),choice);}
  else assert.throws(()=>new api.PhraseRow({...options(),note:value}),api.M8ValidationError);
 }
 assert.equal(api.PhraseRow.resolveNote(127).label,'G-B');
 for(const value of [-1,256,0.5,NaN,Infinity,{},'not a note'])assert.throws(()=>api.PhraseRow.resolveNote(value),api.M8ValidationError);
});
test('fresh Phrase rows reject wrappers, invalid references and collection shapes',()=>{
 const bad=x=>assert.throws(()=>new api.PhraseRow(x),api.M8ValidationError);
 for(const note of ['C-4',api.PhraseRow.resolveNote(0)])bad({...options(),note});
 for(const instrument of [-1,128,255,0.5,'0'])bad({...options(),instrument});
 for(const extra of [{raw:{}},{display:{}},{skipValidation:true}])bad({...options(),...extra});
 for(const fx of [[],Array(3),[...fxs(options()),fxs(options())[0]]])bad({...options(),fx});
 for(const rows of [[],Array(16),Array(15).fill(options())])assert.throws(()=>new api.Phrase({rows}),api.M8ValidationError);
 assert.throws(()=>new api.Phrase({rows:Array(16).fill(options()),raw:{}}),api.M8ValidationError);
});
test('rows and phrases copy FX independently while keeping collections fixed',()=>{
 const row=new api.PhraseRow({...options(),note:0});const p=new api.Phrase({rows:Array(16).fill(row)}),copy=p.clone();
 fxs(p.rows[0])[0].command=0xfe;fxs(p.rows[0])[0].value=47;
 assert.equal(fxs(p.rows[1])[0].value,0);assert.equal(fxs(row)[0].value,0);assert.equal(fxs(copy.rows[0])[0].value,0);
 const r=p.rows[0].clone();fxs(r)[0].value=48;assert.equal(fxs(p.rows[0])[0].value,47);
 assert.throws(()=>p.rows.push(row),TypeError);row.note=1;assert.equal((p.rows[0].note?.value ?? null),0);assert.throws(()=>{delete row.fx3},TypeError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} stored note, reference and volume outliers survive all copy paths`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0xaee]=129;bytes[0xaef]=254;bytes[0xaf0]=254;
 const song=api.readSong(bytes),p=song.phrases[0],row=p.rows[0];
 for(const r of [row,row.clone(),new api.PhraseRow(row),p.clone().rows[0],new api.Phrase({rows:p.rows}).rows[0],song.clone().phrases[0].rows[0]]){
  assert.equal((r.note?.value ?? null),129);assert.equal(r.note.known,false);assert.equal(r.volume,254);assert.equal(r.instrument,254);
 }
 const {scale,key,metadata:_sourceMetadata,...v}=song;const authored=fixtureConstruct(api.Song, {...v,key:key.value});assert.equal((authored.phrases[0].rows[0].note?.value ?? null),129);
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 assert.throws(()=>new api.PhraseRow({...row,note:(row.note?.value ?? null)}),api.M8ValidationError);
});
test('Phrase clone retains context; explicit detached copies and Song rebinding remain unchanged',()=>{
 const song=load('FX_CTX_A'),p=song.phrases[0],clone=p.clone();
 assert.deepEqual(clone.resolveFX(0,fxSlot(0)),p.resolveFX(0,fxSlot(0)));assert.equal(new api.Phrase(p).resolveFX(0,fxSlot(0)).status,'requires_instrument');
 fxs(clone.rows[0])[0].value=39;assert.notEqual(fxs(p.rows[0])[0].value,39);
 const {scale,key,metadata:_sourceMetadata,...values}=song;const installed=fixtureConstruct(api.Song, {...values,key:key.value,phrases:[{rows:p.rows.map(r=>({...r,note:(r.note?.value ?? null)}))},...song.phrases.slice(1)]});assert.equal((installed.phrases[0].rows[0].note?.value ?? null),(p.rows[0].note?.value ?? null));
 const copy=song.clone();copy.instruments[0].setModulator(0,0,128,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));
 assert.notDeepEqual(copy.phrases[0].resolveFX(0,fxSlot(1)),song.phrases[0].resolveFX(0,fxSlot(1)));
});
test('authoring consumes each caller scalar once',()=>{
 let reads=0;const r=new api.PhraseRow({...options(),get note(){return ++reads===1?0:129;}});assert.equal(reads,1);assert.equal((r.note?.value ?? null),0);
});
