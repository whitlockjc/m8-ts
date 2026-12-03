'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(version,name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
const inst=name=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${name}.m8i`));
const state=t=>t.rows.map(r=>({transpose:r.transpose,volume:r.volume,...fxInputs(fxs(r).map(f=>[f.command,f.value]))}));
for(const version of ['6.5.x','6.6.x'])test(`${version} Table replacement owns all rows and FX without changing other resources`,()=>{
 const song=load(version),fixture=load('6.5.x','TABLES');
 song.setInstrument(0,instrumentForSong(song, inst('SAM_TABLE')));const instrumentTable=song.instruments[0].table,originalInstrumentTable=state(instrumentTable);
 const old=song.tables.slice(),source=song.metadata.source.bytes;
 const keys=['rows','chains','phrases','instruments','grooves','scales','eqs','midiMappings','midiSettings','mixer','effects'];
 const before=keys.map(k=>song[k]);
 for(const index of [0,255]){
  const input=fixture.tables[index],original=state(input),installed=song.setTable(index,input);
  assert.equal(song.tables[index],installed);assert.notEqual(installed,input);assert.notEqual(installed.rows,input.rows);
  assert.deepEqual(state(installed),original);assert.equal(installed.instrument,index===0?song.instruments[0]:undefined);
  for(let i=0;i<16;i++){
   assert.notEqual(installed.rows[i],input.rows[i]);assert.notEqual(fxs(installed.rows[i]),fxs(input.rows[i]));
   installed.rows[i].transpose=(input.rows[i].transpose+1)%256;
   for(let j=0;j<3;j++){assert.notEqual(fxs(installed.rows[i])[j],fxs(input.rows[i])[j]);fxs(installed.rows[i])[j].value=(fxs(input.rows[i])[j].value+1)%256;}
  }
  assert.deepEqual(state(input),original);
  const copy=song.clone();assert.deepEqual(state(copy.tables[index]),state(installed));assert.equal(copy.tables[index].instrument,index===0?copy.instruments[0]:undefined);
  fxs(copy.tables[index].rows[0])[0].value=(fxs(installed.rows[0])[0].value+1)%256;
  assert.notEqual(fxs(copy.tables[index].rows[0])[0].value,fxs(installed.rows[0])[0].value);
  assert.throws(()=>installed.rows.pop(),TypeError);assert.throws(()=>{delete installed.rows[0].fx3},TypeError);
 }
 for(let i=1;i<255;i++)assert.equal(song.tables[i],old[i]);assert.equal(old.length,256);
 keys.forEach((k,i)=>assert.equal(song[k],before[i]));assert.equal(song.instruments[0].table,song.tables[0]);assert.notEqual(song.instruments[0].table,instrumentTable);
 assert.deepEqual(state(instrumentTable),originalInstrumentTable);assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.tables[0]=fixture.tables[0]},TypeError);assert.throws(()=>song.tables.push(fixture.tables[0]),TypeError);
 assert.throws(()=>{song.tables.length=0},TypeError);assert.throws(()=>{song.tables=[]},TypeError);
});
test('invalid Table replacement rejects atomically; same-slot input is copied',()=>{
 const song=load('6.5.x'),input=song.tables[0],bank=song.tables;
 for(const index of [-1,256,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])assert.throws(()=>song.setTable(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{rows:input.rows},Object.create(api.Table.prototype),song.phrases[0]])assert.throws(()=>song.setTable(0,value),api.M8ValidationError);
 assert.equal(song.tables,bank);const copy=song.setTable(0,input);assert.notEqual(copy,input);assert.deepEqual(state(copy),state(input));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} read volume outliers and arbitrary FX survive replacement and Song copies`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);raw[0xe6]=254;
 const source=api.readInstrument(raw),input=source.table,song=load(version);
 fxs(input.rows[0])[0].command=254;fxs(input.rows[0])[0].value=255;
 const installed=song.setTable(255,input);
 for(const copy of [installed,installed.clone(),song.clone().tables[255],fixtureConstruct(api.Song, song).tables[255]]){
  assert.deepEqual(state(copy),state(input));assert.equal(copy.instrument,undefined);
  assert.equal(copy.rows[0].volume,254);assert.equal(copy.resolveFX(0,fxSlot(0)).status,'unrecognized');
  assert.throws(()=>{copy.rows[0].volume=254},api.M8ValidationError);
 }
 installed.rows[0].transpose=255;fxs(installed.rows[0])[0].value=1;
 assert.equal(fxs(input.rows[0])[0].value,255);assert.equal(installed.rows[0].volume,254);
});
test('source owner is detached; instrument and modulator FX require explicit per-call context',()=>{
 const song=load('6.6.x'),sampler=inst('SAM_TABLE'),wav=inst('WAV_TABLE'),input=sampler.table;
 fxs(input.rows[0])[0].command=0x83;fxs(input.rows[0])[1].command=0x93;fxs(input.rows[0])[2].command=0;
 const stored=state(input);assert.equal(input.fxCommandDisplay(0,fxSlot(0)),'PLY');
 const installed=song.setTable(0,input);
 for(const copy of [installed,installed.clone(),song.clone().tables[0]]){
  assert.equal(copy.instrument,undefined);
  for(const slot of [0,1]){
   assert.equal(copy.resolveFX(0,fxSlot(slot)).status,'requires_instrument');assert.equal(copy.fxCommandDisplay(0,fxSlot(slot)),'---');
   for(const owner of [sampler,wav])assert.deepEqual(copy.resolveFX(0,fxSlot(slot),owner),input.resolveFX(0,fxSlot(slot),owner));
   assert.equal(copy.resolveFX(0,fxSlot(slot)).status,'requires_instrument');
  }
  assert.equal(copy.fxCommandDisplay(0,fxSlot(0),sampler),'PLY');assert.notEqual(copy.fxCommandDisplay(0,fxSlot(0),wav),'PLY');
  assert.equal(copy.fxCommandDisplay(0,fxSlot(2)),'ARP');assert.deepEqual(state(copy),stored);
 }
 song.setInstrument(0,instrumentForSong(song, wav));const next=song.setTable(0,input);assert.equal(next.instrument,song.instruments[0]);
 assert.deepEqual(next.resolveFX(0,fxSlot(0)),input.resolveFX(0,fxSlot(0),song.instruments[0]));assert.equal(input.instrument,sampler);assert.deepEqual(state(input),stored);
});
