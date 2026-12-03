'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{eqBandStateOf:state}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const keys=['lowBand','midBand','highBand'];
const band=()=>new api.EQBand({type:0,mode:0,frequency:1000,gain:1.25,q:50});
test('EQ band assignment copies independently, detaches prior bands and rejects invalid input atomically',()=>{
 const b=band(),eq=new api.EQ({lowBand:b,midBand:b,highBand:b});
 for(const key of keys){
  const before=eq[key],others=keys.filter(k=>k!==key).map(k=>eq[k]);
  eq[key]=b;const installed=eq[key];assert.notEqual(installed,b);assert.notEqual(installed,before);
  assert.deepEqual(state(installed),state(b));
  installed.gain=2;assert.equal(b.gain,1.25);assert.equal(before.gain,1.25);
  before.gain=3;assert.equal(installed.gain,2);
  eq[key]=installed;assert.notEqual(eq[key],installed);assert.deepEqual(state(eq[key]),state(installed));
  const current=eq[key];
  for(const value of [null,undefined,0,'band',true,{},[],{type:0,mode:0,frequency:1000,gain:0,q:1},eq,Object.create(api.EQBand.prototype)]){
   assert.throws(()=>{eq[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQ.${key}`);
   assert.equal(eq[key],current);
  }
  keys.filter(k=>k!==key).forEach((k,i)=>assert.equal(eq[k],others[i]));
 }
 for(const copy of [eq.clone(),new api.EQ(eq)])for(const key of keys){assert.notEqual(copy[key],eq[key]);assert.deepEqual(state(copy[key]),state(eq[key]));}
});
for(const version of ['6.5.x','6.6.x'])test(`${version} assignments preserve outliers through Song/global EQ ownership and cloning`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
 for(let i=0;i<3;i++){
  const offset=0x1b65e+i*6;bytes[offset]=255;bytes.writeUInt16LE(i===1?0:65535,offset+1);
  bytes.writeInt16LE(i===1?32767:-32768,offset+3);bytes[offset+5]=i===1?0:255;
 }
 const song=api.readSong(bytes),sources=keys.map(k=>song.mixer.eq[k].clone());
 const eqs=[song.eqs[0],song.mixer.eq,song.effects.modFx.eq,song.effects.delay.eq,song.effects.reverb.eq];
 for(const eq of eqs)for(const [i,key] of keys.entries()){
  eq[key]=sources[i];assert.notEqual(eq[key],sources[i]);assert.deepEqual(state(eq[key]),state(sources[i]));
  assert.deepEqual(state(eq.clone()[key]),state(sources[i]));
  assert.throws(()=>{eq[key].frequency=0},api.M8ValidationError);
 }
 const clone=song.clone(),copied=[clone.eqs[0],clone.mixer.eq,clone.effects.modFx.eq,clone.effects.delay.eq,clone.effects.reverb.eq];
 for(const [i,eq] of eqs.entries())for(const key of keys){assert.notEqual(copied[i][key],eq[key]);assert.deepEqual(state(copied[i][key]),state(eq[key]));}
 clone.eqs[0].lowBand.frequency=1000;assert.equal(song.eqs[0].lowBand.frequency,65535);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
