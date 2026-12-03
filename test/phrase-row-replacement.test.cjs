'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(v,n='DEFAULT')=>fs.readFileSync(`${root}/fixtures/${v}/songs/${n}.m8s`);
const load=(v,n)=>api.readSong(bytes(v,n));
const inst=n=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${n}.m8i`));
const state=r=>({note:(r.note?.value ?? null),instrument:r.instrument,volume:r.volume,...fxInputs(fxs(r).map(f=>[f.command,f.value]))});
const empty=()=>new api.PhraseRow({note:255,instrument:null,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
for(const version of ['6.5.x','6.6.x'])test(`${version} replacement copies fixture rows and FX, retaining references and independent clones`,()=>{
 const song=load(version),fixture=load('6.5.x','PHRASES'),phrase=song.phrases[0],bank=song.phrases,chains=song.chains,source=song.metadata.source.bytes;
 for(const index of [0,15]){
  const before=phrase.rows,previous=before[index],input=fixture.phrases[254].rows[index],original=state(input),installed=phrase.setRow(index,input);
  assert.equal(phrase.rows[index],installed);assert.notEqual(installed,input);assert.deepEqual(state(installed),original);
  assert.equal(phrase.rows,before);assert.notEqual(previous,installed);
  for(let i=0;i<16;i++)if(i!==index)assert.equal(phrase.rows[i],before[i]);
  for(let i=0;i<3;i++){assert.notEqual(fxs(installed)[i],fxs(input)[i]);fxs(installed)[i].value=(fxs(input)[i].value+1)%256;}
  assert.deepEqual(state(input),original);input.instrument=null;assert.equal(installed.instrument,original.instrument);
 }
 for(const copy of [phrase.clone(),new api.Phrase(phrase),song.clone().phrases[0],fixtureConstruct(api.Song, song).phrases[0]]){
  assert.deepEqual(copy.rows.map(state),phrase.rows.map(state));fxs(copy.rows[0])[0].value=(fxs(phrase.rows[0])[0].value+1)%256;
  assert.notEqual(fxs(copy.rows[0])[0].value,fxs(phrase.rows[0])[0].value);copy.setRow(15,empty());assert.notEqual(copy.rows[15],phrase.rows[15]);
 }
 assert.equal(song.phrases,bank);assert.equal(song.chains,chains);assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{phrase.rows=[]},TypeError);assert.throws(()=>{phrase.rows[0]=empty()},TypeError);assert.throws(()=>phrase.rows.pop(),TypeError);
 assert.throws(()=>{phrase.rows.length=0},TypeError);assert.throws(()=>{delete phrase.rows[0].fx3},TypeError);
});
test('invalid replacement is atomic and same-slot replacement copies all FX',()=>{
 const p=new api.Phrase({rows:Array.from({length:16},empty)}),before=p.rows;
 for(const index of [-1,16,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()]){
  assert.throws(()=>p.setRow(index,before[0]),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Phrase.setRow.index');assert.equal(p.rows,before);
 }
 for(const row of [null,undefined,{},[],state(before[0]),Object.create(api.PhraseRow.prototype),new api.ChainRow({phrase:null,transpose:0})]){
  assert.throws(()=>p.setRow(0,row),api.M8ValidationError);assert.equal(p.rows,before);
 }
 const previous=before[0],copy=p.setRow(0,previous);assert.notEqual(copy,previous);assert.deepEqual(state(copy),state(previous));
 fxs(copy).forEach((f,i)=>assert.notEqual(f,fxs(previous)[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} stored outliers and unresolved FX survive row replacement and parent copies`,()=>{
 const raw=bytes(version);raw[0xaee]=129;raw[0xaef]=254;raw[0xaf0]=254;
 const input=api.readSong(raw).phrases[0].rows[0],song=load(version);fxs(input)[0].command=254;fxs(input)[0].value=255;
 const installed=song.phrases[0].setRow(15,input);
 for(const row of [installed,installed.clone(),song.clone().phrases[0].rows[15],fixtureConstruct(api.Song, song).phrases[0].rows[15]])assert.deepEqual(state(row),state(input));
 installed.note=0;assert.equal((input.note?.value ?? null),129);assert.equal(installed.instrument,254);assert.equal(installed.volume,254);
 assert.equal(song.phrases[0].resolveFX(15,fxSlot(0)).status,'unrecognized');
});
test('FX context follows destination bank and local history after replacement, without rewriting bytes',()=>{
 const source=load('6.6.x','FX_CTX_A'),song=load('6.6.x');source.setInstrument(0,instrumentForSong(source, inst('SAM_PARAMS')));song.setInstrument(0,instrumentForSong(song, inst('WAV_PARAMS')));
 const input=empty();input.instrument=0;fxs(input)[0].command=0x83;fxs(input)[1].command=0x93;
 source.phrases[0].setRow(0,input);assert.equal(source.phrases[0].fxCommandDisplay(0,fxSlot(0)),'PLY');
 const p=song.phrases[0];p.setRow(0,source.phrases[0].rows[0]);const following=input.clone();following.instrument=null;p.setRow(1,following);
 for(const slot of [0,1])assert.deepEqual(p.resolveFX(1,fxSlot(slot)),p.resolveFX(1,fxSlot(slot),song.instruments[0]));
 assert.notEqual(p.fxCommandDisplay(1,fxSlot(0)),'PLY');const stored=p.rows.map(state),copy=song.clone();
 p.setRow(0,empty());assert.equal(p.resolveFX(1,fxSlot(0)).status,'requires_instrument');assert.equal(p.resolveFX(1,fxSlot(1)).status,'requires_instrument');
 assert.deepEqual(state(p.rows[1]),stored[1]);assert.equal(copy.phrases[0].resolveFX(1,fxSlot(0)).status,'resolved');
 copy.setInstrument(0,instrumentForSong(copy, inst('SAM_PARAMS')));assert.equal(copy.phrases[0].fxCommandDisplay(1,fxSlot(0)),'PLY');
 const detached=new api.Phrase(p);detached.setRow(0,input);assert.equal(detached.resolveFX(0,fxSlot(0)).status,'requires_instrument');
 for(const name of ['FX_CTX_A','FX_CTX_B','FX_CTX_C']){const r=load('6.6.x',name).phrases[0].rows[0];detached.setRow(0,r);assert.deepEqual(state(detached.rows[0]),state(r));}
});
