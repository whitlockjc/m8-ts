'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(v,n='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${v}/songs/${n}.m8s`));
const inst=n=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${n}.m8i`));
const state=r=>({transpose:r.transpose,volume:r.volume,...fxInputs(fxs(r).map(f=>[f.command,f.value]))});
const empty=()=>new api.TableRow({transpose:0,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
for(const version of ['6.5.x','6.6.x'])test(`${version} Table row replacement copies fixture controls/FX and keeps other resources intact`,()=>{
 const song=load(version),fixture=load('6.5.x','TABLES'),table=song.tables[255],bank=song.tables,source=song.metadata.source.bytes;
 song.setInstrument(0,instrumentForSong(song, inst('SAM_TABLE')));const instrumentTable=song.instruments[0].table,originalInstrument=instrumentTable.rows.map(state);
 for(const index of [0,15]){
  const before=table.rows,previous=before[index],input=fixture.tables[255].rows[index],original=state(input),installed=table.setRow(index,input);
  assert.equal(table.rows[index],installed);assert.notEqual(installed,input);assert.deepEqual(state(installed),original);
  assert.equal(table.rows,before);assert.notEqual(previous,installed);
  for(let i=0;i<16;i++)if(i!==index)assert.equal(table.rows[i],before[i]);
  for(let i=0;i<3;i++){assert.notEqual(fxs(installed)[i],fxs(input)[i]);fxs(installed)[i].value=(fxs(input)[i].value+1)%256;}
  assert.deepEqual(state(input),original);input.volume=null;assert.equal(installed.volume,original.volume);
 }
 for(const copy of [table.clone(),song.clone().tables[255],fixtureConstruct(api.Song, song).tables[255]]){
  assert.deepEqual(copy.rows.map(state),table.rows.map(state));fxs(copy.rows[0])[0].value=(fxs(table.rows[0])[0].value+1)%256;
  assert.notEqual(fxs(copy.rows[0])[0].value,fxs(table.rows[0])[0].value);copy.setRow(15,empty());assert.notEqual(copy.rows[15],table.rows[15]);
 }
 // setInstrument changed the Song table bank before the local row edits, not their target object.
 assert.equal(song.tables[1],bank[1]);assert.deepEqual(instrumentTable.rows.map(state),originalInstrument);
 assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{table.rows=[]},TypeError);assert.throws(()=>{table.rows[0]=empty()},TypeError);assert.throws(()=>table.rows.pop(),TypeError);
 assert.throws(()=>{table.rows.length=0},TypeError);assert.throws(()=>{delete table.rows[0].fx3},TypeError);
});
test('invalid replacement is atomic and same-slot replacement independently copies all FX',()=>{
 const t=new api.Table({rows:Array.from({length:16},empty)}),before=t.rows;
 for(const index of [-1,16,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()]){
  assert.throws(()=>t.setRow(index,before[0]),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Table.setRow.index');assert.equal(t.rows,before);
 }
 for(const row of [null,undefined,{},[],state(before[0]),Object.create(api.TableRow.prototype),new api.ChainRow({phrase:null,transpose:0})]){
  assert.throws(()=>t.setRow(0,row),api.M8ValidationError);assert.equal(t.rows,before);
 }
 const previous=before[0],copy=t.setRow(0,previous);assert.notEqual(copy,previous);assert.deepEqual(state(copy),state(previous));fxs(copy).forEach((f,i)=>assert.notEqual(f,fxs(previous)[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} loaded volume outliers and arbitrary FX survive row replacement and Song cloning`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);raw[0xe6]=254;
 const owner=api.readInstrument(raw),input=owner.table.rows[0],song=load(version);fxs(input)[0].command=254;fxs(input)[0].value=255;input.transpose=255;
 const installed=song.tables[0].setRow(15,input);
 for(const row of [installed,installed.clone(),song.clone().tables[0].rows[15],fixtureConstruct(api.Song, song).tables[0].rows[15]])assert.deepEqual(state(row),state(input));
 installed.transpose=0;assert.equal(input.transpose,255);assert.equal(installed.volume,254);assert.throws(()=>{installed.volume=254},api.M8ValidationError);
 assert.equal(song.tables[0].resolveFX(15,fxSlot(0)).status,'unrecognized');
});
test('instrument and modulator FX retain destination context and explicit overrides; bank tables stay detached',()=>{
 const sampler=inst('SAM_TABLE'),wav=inst('WAV_TABLE'),song=load('6.6.x'),input=sampler.table.rows[0];
 fxs(input)[0].command=0x83;fxs(input)[1].command=0x93;fxs(input)[2].command=0;
 assert.equal(sampler.table.fxCommandDisplay(0,fxSlot(0)),'PLY');const stored=state(input);
 const installed=wav.table.setRow(15,input);assert.equal(wav.table.instrument,wav);
 for(const slot of [0,1])assert.deepEqual(wav.table.resolveFX(15,fxSlot(slot)),sampler.table.resolveFX(0,fxSlot(slot),wav));
 assert.notEqual(wav.table.fxCommandDisplay(15,fxSlot(0)),'PLY');assert.equal(wav.table.fxCommandDisplay(15,fxSlot(0),sampler),'PLY');
 assert.equal(wav.table.fxCommandDisplay(15,fxSlot(2)),'ARP');assert.deepEqual(state(installed),stored);
 const instrumentCopy=wav.clone();assert.equal(instrumentCopy.table.instrument,instrumentCopy);assert.deepEqual(state(instrumentCopy.table.rows[15]),stored);
 fxs(instrumentCopy.table.rows[15])[0].value=(fxs(installed)[0].value+1)%256;assert.notEqual(fxs(instrumentCopy.table.rows[15])[0].value,fxs(installed)[0].value);
 const clone=wav.table.clone();assert.equal(clone.instrument,wav);assert.deepEqual(state(clone.rows[15]),stored);
 const detached=song.tables[0];detached.setRow(15,input);
 for(const slot of [0,1]){assert.equal(detached.resolveFX(15,fxSlot(slot)).status,'requires_instrument');assert.deepEqual(detached.resolveFX(15,fxSlot(slot),wav),wav.table.resolveFX(15,fxSlot(slot)));assert.equal(detached.resolveFX(15,fxSlot(slot)).status,'requires_instrument');}
 assert.equal(detached.instrument,undefined);assert.equal(detached.fxCommandDisplay(15,fxSlot(2)),'ARP');assert.deepEqual(state(input),stored);
});
