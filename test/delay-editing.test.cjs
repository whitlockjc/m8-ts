'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const keys=['timeLeft','timeRight','feedback','width','reverbSend'];
for(const range of ['6.5.x','6.6.x'])test(`${range} Delay edits validate bounds, preserve provenance and clone controls/EQ independently`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 // Preserve unrelated unknown ModFX type through Song edits/copies.
 bytes[0x1a5da]=255;
 const song=api.readSong(bytes),d=song.effects.delay;
 const input={timeLeft:1,timeRight:2,feedback:3,width:4,reverbSend:5,eq:d.eq};
 const detached=new api.Delay(input);input.timeLeft=99;assert.equal(detached.timeLeft,1);assert.notEqual(detached.eq,d.eq);
 for(const key of keys){
  for(const value of [0,255]){d[key]=value;assert.equal(d[key],value);}
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,{},1n,Symbol()]){
   const before={...d};assert.throws(()=>{d[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`Delay.${key}`);assert.deepEqual({...d},before);
  }
 }
 d.timeLeft=16;d.timeRight=32;d.feedback=64;
 assert.equal(api.display.hex(d.timeLeft)+':'+api.display.hex(d.timeRight),'10:20');assert.equal(api.display.hex(d.feedback),'40');
 assert.throws(()=>{d.display={}},TypeError);const priorEQ=d.eq;d.eq=priorEQ;assert.notEqual(d.eq,priorEQ);
 for(const copy of [d.clone(),new api.Delay(d),song.effects.clone().delay,new api.Effects(song.effects).delay,song.clone().effects.delay]){
  assert.deepEqual(copy,d);assert.notEqual(copy,d);assert.notEqual(copy.eq,d.eq);
  for(const key of keys)copy[key]=0;
  copy.eq.lowBand.gain=1;
  assert.deepEqual(keys.map(key=>d[key]),[16,32,64,255,255]);assert.notEqual(copy.eq.lowBand.gain,d.eq.lowBand.gain);
 }
 assert.equal(song.clone().effects.modFx.type.value,255);assert.equal(song.clone().effects.modFx.type.known,false);
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
});
