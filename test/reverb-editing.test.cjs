'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const keys=['roomSize','decay','shimmer','depth','frequency','width'];
for(const range of ['6.5.x','6.6.x'])test(`${range} Reverb edits validate bounds and clone controls/EQ independently`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0x1a5da]=255;
 const song=api.readSong(bytes),r=song.effects.reverb;
 const input={roomSize:1,decay:2,shimmer:3,depth:4,frequency:5,width:6,eq:r.eq};
 const detached=new api.Reverb(input);input.decay=99;assert.equal(detached.decay,2);assert.notEqual(detached.eq,r.eq);
 for(const key of keys){
  for(const value of [0,255]){r[key]=value;assert.equal(r[key],value);}
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,{},1n,Symbol()]){
   const before={...r};assert.throws(()=>{r[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`Reverb.${key}`);assert.deepEqual({...r},before);
  }
 }
 r.decay=16;assert.equal(r.shimmer,255);r.shimmer=32;assert.equal(r.decay,16);
 r.depth=64;r.frequency=128;
 assert.equal(api.display.hex(r.decay)+':'+api.display.hex(r.shimmer),'10:20');assert.equal(api.display.hex(r.depth)+':'+api.display.hex(r.frequency),'40:80');
 assert.throws(()=>{r.display={}},TypeError);const priorEQ=r.eq;r.eq=priorEQ;assert.notEqual(r.eq,priorEQ);
 for(const copy of [r.clone(),new api.Reverb(r),song.effects.clone().reverb,new api.Effects(song.effects).reverb,song.clone().effects.reverb]){
  assert.deepEqual(copy,r);assert.notEqual(copy,r);assert.notEqual(copy.eq,r.eq);
  for(const key of keys)copy[key]=0;
  copy.eq.lowBand.gain=1;
  assert.deepEqual(keys.map(key=>r[key]),[255,16,32,64,128,255]);assert.notEqual(copy.eq.lowBand.gain,r.eq.lowBand.gain);
 }
 const cloned=song.clone();assert.equal(cloned.effects.modFx.type.value,255);assert.equal(cloned.effects.modFx.type.known,false);
 assert.deepEqual(Buffer.from(cloned.metadata.source.bytes),bytes);
});
