'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const keys=['depth','frequency','width','reverbSend'];
for(const range of ['6.5.x','6.6.x'])test(`${range} ModFX edits validate schema choices and preserve independent copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.effects.modFx;
 for(const key of keys){
  for(const value of [0,255]){m[key]=value;assert.equal(m[key],value);}
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,{},1n,Symbol()]){
   const before={...m};assert.throws(()=>{m[key]=value},api.M8ValidationError);assert.deepEqual({...m},before);
  }
 }
 for(const value of [0,1,2]){m.type=value;assert.equal(m.type.value,value);assert.ok(m.type.known);}

 if(range==='6.6.x'){m.type=m.resolveType('COMB').value;assert.equal(m.type.value,3);assert.equal(api.display.hex(m.type.value)+' '+m.type.label,'03 COMB');}
 else {assert.throws(()=>{m.type=3},api.M8ValidationError);assert.throws(()=>m.resolveType('COMB'),api.M8ValidationError);}
 for(const value of [-1,4,255,256,1.5,NaN,Infinity,null,undefined,'FLANGER',true,{},m.resolveType(0)]){
  const before=m.type;assert.throws(()=>{m.type=value},api.M8ValidationError);assert.equal(m.type,before);
 }
 m.depth=16;m.frequency=32;assert.equal(api.display.hex(m.depth)+':'+api.display.hex(m.frequency),'10:20');
 assert.throws(()=>{m.type.label='other'},TypeError);const priorEQ=m.eq;m.eq=priorEQ;assert.notEqual(m.eq,priorEQ);
 for(const copy of [m.clone(),new api.ModFX(m),song.effects.clone().modFx,new api.Effects(song.effects).modFx,song.clone().effects.modFx]){
  assert.deepEqual(copy,m);assert.notEqual(copy,m);assert.notEqual(copy.eq,m.eq);
  assert.equal(copy.resolveType(3).known,range==='6.6.x');
  copy.type=0;copy.depth=1;copy.eq.lowBand.gain=1;
  assert.notEqual(copy.type.value,m.type.value);assert.equal(m.depth,16);assert.notEqual(copy.eq.lowBand.gain,m.eq.lowBand.gain);
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
});
for(const [range,code] of [['6.5.x',3],['6.5.x',255],['6.6.x',255]])test(`${range} unknown ModFX ${code} survives edits and copies until explicitly replaced`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0x1a5da]=code;
 const song=api.readSong(bytes),m=song.effects.modFx;
 assert.equal(m.type.known,false);assert.equal(m.type.value,code);
 m.depth=255;m.frequency=0;m.width=128;m.reverbSend=64;
 for(const copy of [m.clone(),new api.ModFX(m),song.effects.clone().modFx,song.clone().effects.modFx]){
  assert.equal(copy.type.value,code);assert.equal(copy.type.known,false);
  assert.equal(copy.resolveType(3).known,range==='6.6.x');
  assert.throws(()=>{copy.type=code},api.M8ValidationError);assert.equal(copy.type.value,code);
  copy.type=copy.resolveType('CHORUS').value;assert.equal(copy.type.value,0);assert.equal(m.type.value,code);
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
});
