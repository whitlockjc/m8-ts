'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const load=(prefix,range='6.5.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${prefix}_TABLE.m8i`));
for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT','MID'])test(`${prefix} table editing, ownership and clones`,()=>{
 const i=load(prefix), bytes=i.metadata.source.bytes,t=i.table,row=t.rows[0],fx=fxs(row)[0];
 assert.equal(t.instrument,i);assert.equal('instrument' in row,false);assert.equal('instrument' in fx,false);
 assert.equal(t.rows.length,16);assert.equal(fxs(row).length,3);
 for(const [target,key,valid] of [[row,'transpose',[0,255]],[row,'volume',[0,127,null]],[fx,'command',[0,255]],[fx,'value',[0,255]]]){
  for(const value of valid){target[key]=value;assert.equal(target[key],key==='command'&&value===255?null:value);}
  for(const value of [-1,256,0.5,NaN,Infinity,'1',undefined,{},...(key==='volume'?[128,254,255]:key==='command'?[]:[null])]){
   const before=JSON.stringify(t);assert.throws(()=>{target[key]=value},api.M8ValidationError);assert.equal(JSON.stringify(t),before);
  }
 }
 for(const object of [t,row,fx]){
  const copy=object.clone();if(copy instanceof api.Table)assert.equal(copy.instrument,i);assert.notEqual(copy,object);
  const copiedFx=copy instanceof api.Table?fxs(copy.rows[0])[0]:copy instanceof api.TableRow?fxs(copy)[0]:copy;
  copiedFx.value=17;assert.equal(fx.value,255);
 }
 const clone=i.clone();assert.equal(clone.table.instrument,clone);assert.equal('instrument' in fxs(clone.table.rows[0])[0],false);
 clone.table.rows[0].transpose=12;assert.equal(row.transpose,255);
 assert.deepEqual(i.metadata.source.bytes,bytes);assert.deepEqual(clone.metadata.source.bytes,bytes);
 assert.throws(()=>t.rows.push(row),TypeError);assert.throws(()=>{t.rows[0]=row.clone()},TypeError);
 assert.throws(()=>{delete row.fx3},TypeError);assert.throws(()=>{row.fx4=fx.clone()},TypeError);
 assert.throws(()=>{fx.instrument=clone},TypeError);
});
test('modulator replacements update command labels while preserving both stored bytes',()=>{
 const i=load('WAV');const fx=fxs(i.table.rows[0])[0];fx.command=0x93;fx.value=0xd6;
 i.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));
 assert.equal(i.table.resolveFX(0,fxSlot(0)).command.label,'AT1');
 i.setModulator(0,0,128,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));
 assert.notEqual(i.table.resolveFX(0,fxSlot(0)).command.label,'AT1');assert.equal(fx.command,0x93);assert.equal(fx.value,0xd6);
 const clone=i.clone();const label=clone.table.resolveFX(0,fxSlot(0)).command.label;
 i.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));
 assert.equal(clone.table.resolveFX(0,fxSlot(0)).command.label,label);
});
for(const range of ['6.5.x','6.6.x'])test(`Song bank and embedded table context ${range}`,()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`));
 const t=song.tables[0];assert.equal(t.instrument,undefined);fxs(t.rows[0])[0].command=0x83;
 assert.equal(t.resolveFX(0,fxSlot(0)).status,'requires_instrument');t.rows[0].volume=null;
 const copy=t.clone();copy.rows[0].transpose=12;assert.notEqual(t.rows[0].transpose,12);
});
test('all command bytes match existing catalogs for each actual instrument owner',()=>{
 const {createCommandResolver}=require('../dist/src/table');
 for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT','MID']){
  const bytes=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${prefix}_TABLE.m8i`);
  const parsed=api.parseM8(bytes),i=api.readInstrument(bytes);
  const resolve=createCommandResolver({type:i.type,schemaVersion:parsed.schemaVersion},parsed.data.instrument.body.modulators);
  const fx=fxs(i.table.rows[0])[0];
  for(let value=0;value<256;value++){fx.command=value;assert.equal(fx.command,value===255?null:value);const expected=resolve(value),result=i.table.resolveFX(0,fxSlot(0));if(value===255){assert.deepEqual(result,{status:'unset'});continue;}if(expected.known)assert.deepEqual(result,{status:'resolved',command:expected});else assert.deepEqual(result,{status:'unrecognized',value});}
  assert.throws(()=>new api.Table(i.table,{}),api.M8ValidationError);

 }
});
test('Song construction copies embedded tables and rebinds their owners',()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`));
 const source=instrumentForSong(song,load('SAM'));
 const {scale,key,metadata:_sourceMetadata,...songValues}=song;
 const copy=fixtureConstruct(api.Song, {...songValues,key:key.value,instruments:[source,...song.instruments.slice(1)]});
 const embedded=copy.instruments[0];
 assert.notEqual(embedded,source);assert.equal(embedded.table.instrument,embedded);
 assert.equal('instrument' in fxs(embedded.table.rows[0])[0],false);
 fxs(embedded.table.rows[0])[0].value=73;
 assert.notEqual(fxs(source.table.rows[0])[0].value,73);
});
