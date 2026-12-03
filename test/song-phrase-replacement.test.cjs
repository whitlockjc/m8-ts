'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(version,name='DEFAULT')=>fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`);
const load=(version,name)=>api.readSong(bytes(version,name));
const inst=name=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${name}.m8i`));
const state=p=>p.rows.map(r=>({note:(r.note?.value ?? null),instrument:r.instrument,volume:r.volume,...fxInputs(fxs(r).map(f=>[f.command,f.value]))}));
for(const version of ['6.5.x','6.6.x'])test(`${version} Phrase replacement copies all rows/FX without changing Chain references`,()=>{
 const song=load(version),fixture=load('6.5.x','PHRASES');
 song.chains[0].rows[0].phrase=0;song.chains[254].rows[15].phrase=254;
 const old=song.phrases.slice(),source=song.metadata.source.bytes;
 const keys=['rows','chains','instruments','tables','grooves','scales','eqs','midiMappings','midiSettings','mixer','effects'];
 const before=keys.map(k=>song[k]),references=song.chains.map(c=>c.rows.map(r=>r.phrase));
 for(const index of [0,254]){
  const input=fixture.phrases[index],original=state(input),installed=song.setPhrase(index,input);
  assert.equal(song.phrases[index],installed);assert.notEqual(installed,input);assert.notEqual(installed.rows,input.rows);
  assert.deepEqual(state(installed),original);
  for(let i=0;i<16;i++){
   assert.notEqual(installed.rows[i],input.rows[i]);assert.notEqual(fxs(installed.rows[i]),fxs(input.rows[i]));
   for(let j=0;j<3;j++){assert.notEqual(fxs(installed.rows[i])[j],fxs(input.rows[i])[j]);fxs(installed.rows[i])[j].value=(fxs(input.rows[i])[j].value+1)%256;}
  }
  assert.deepEqual(state(input),original);
  const copy=song.clone();assert.deepEqual(state(copy.phrases[index]),state(installed));
  fxs(copy.phrases[index].rows[0])[0].value=(fxs(installed.rows[0])[0].value+1)%256;
  assert.notEqual(fxs(copy.phrases[index].rows[0])[0].value,fxs(installed.rows[0])[0].value);
  assert.throws(()=>installed.rows.pop(),TypeError);assert.throws(()=>{delete installed.rows[0].fx3},TypeError);
 }
 for(let i=1;i<254;i++)assert.equal(song.phrases[i],old[i]);assert.equal(old.length,255);
 keys.forEach((k,i)=>assert.equal(song[k],before[i]));assert.deepEqual(song.chains.map(c=>c.rows.map(r=>r.phrase)),references);
 assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.phrases[0]=fixture.phrases[0]},TypeError);assert.throws(()=>song.phrases.push(fixture.phrases[0]),TypeError);
 assert.throws(()=>{song.phrases.length=0},TypeError);assert.throws(()=>{song.phrases=[]},TypeError);
});
test('invalid Phrase inputs reject atomically and same-slot replacement copies',()=>{
 const song=load('6.5.x'),input=song.phrases[0],bank=song.phrases;
 for(const index of [-1,255,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])assert.throws(()=>song.setPhrase(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{rows:input.rows},Object.create(api.Phrase.prototype),song.chains[0]])assert.throws(()=>song.setPhrase(0,value),api.M8ValidationError);
 assert.equal(song.phrases,bank);const copy=song.setPhrase(0,input);assert.notEqual(copy,input);assert.deepEqual(state(copy),state(input));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} stored note/instrument/volume outliers and FX bytes survive replacement and copies`,()=>{
 const raw=bytes(version);raw[0xaee]=129;raw[0xaef]=254;raw[0xaf0]=254;
 const source=api.readSong(raw),input=source.phrases[0],song=load(version);
 fxs(input.rows[0])[0].command=254;fxs(input.rows[0])[0].value=255;
 const installed=song.setPhrase(254,input);
 for(const copy of [installed,installed.clone(),song.clone().phrases[254],fixtureConstruct(api.Song, song).phrases[254]]){
  assert.deepEqual(state(copy),state(input));assert.equal(copy.rows[0].note.known,false);
  assert.equal(copy.resolveFX(0,fxSlot(0)).status,'unrecognized');
 }
 installed.rows[0].note=0;fxs(installed.rows[0])[0].value=1;
 assert.equal((input.rows[0].note?.value ?? null),129);assert.equal(fxs(input.rows[0])[0].value,255);
 assert.equal(installed.rows[0].instrument,254);assert.equal(installed.rows[0].volume,254);
 assert.deepEqual(Buffer.from(source.metadata.source.bytes),raw);
});
test('FX uses destination instruments and follows later replacements and independently cloned Songs',()=>{
 const source=load('6.6.x','FX_CTX_A'),song=load('6.6.x'),input=source.phrases[0];
 source.setInstrument(0,instrumentForSong(source, inst('SAM_PARAMS')));input.rows[0].instrument=0;
 fxs(input.rows[0])[0].command=0x83;fxs(input.rows[0])[1].command=0x93;fxs(input.rows[0])[2].command=0xff;
 assert.equal(input.fxCommandDisplay(0,fxSlot(0)),'PLY');
 song.setInstrument(0,instrumentForSong(song, inst('WAV_PARAMS')));const installed=song.setPhrase(0,input),stored=state(installed);
 const expected=installed.resolveFX(0,fxSlot(0),song.instruments[0]);assert.equal(expected.status,'resolved');
 assert.deepEqual(installed.resolveFX(0,fxSlot(0)),expected);assert.notEqual(installed.fxCommandDisplay(0,fxSlot(0)),'PLY');
 assert.equal(input.fxCommandDisplay(0,fxSlot(0)),'PLY');
 const modExpected=installed.resolveFX(0,fxSlot(1),song.instruments[0]);
 assert.deepEqual(installed.resolveFX(0,fxSlot(1)),modExpected);
 const clone=song.clone();song.setInstrument(0,fixtureConstruct(api.None, {name:'EMPTY'}));
 assert.equal(installed.resolveFX(0,fxSlot(0)).status,'requires_instrument');assert.deepEqual(clone.phrases[0].resolveFX(0,fxSlot(0)),expected);
 assert.equal(installed.resolveFX(0,fxSlot(1)).status,'requires_instrument');assert.deepEqual(clone.phrases[0].resolveFX(0,fxSlot(1)),modExpected);
 assert.deepEqual(state(installed),stored);assert.equal(input.fxCommandDisplay(0,fxSlot(0)),'PLY');
 clone.setInstrument(0,instrumentForSong(clone, inst('SAM_PARAMS')));assert.equal(clone.phrases[0].fxCommandDisplay(0,fxSlot(0)),'PLY');
});
test('FX_CTX fixtures retain commands when destination instrument context is absent',()=>{
 const song=load('6.6.x');song.setInstrument(0,fixtureConstruct(api.None, {name:'EMPTY'}));
 for(const name of ['FX_CTX_A','FX_CTX_B','FX_CTX_C']){
  const input=load('6.6.x',name).phrases[0],installed=song.setPhrase(0,input);
  assert.deepEqual(state(installed),state(input));
  assert.equal(installed.resolveFX(0,fxSlot(0)).status,'requires_instrument');
 }
});
