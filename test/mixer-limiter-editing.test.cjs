'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const keys=['amount','attack','release'];
test('Limiter edits accept endpoints, reject invalid values atomically and clone independently',()=>{
 const input={amount:1,attack:2,release:3},l=new api.MixerLimiterParameters(input);input.amount=99;
 assert.equal(l.amount,1);
 for(const key of keys){for(const value of [0,255]){l[key]=value;assert.equal(l[key],value);}
  const before={...l};
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,1n,Symbol(),{}]){
   assert.throws(()=>{l[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`MixerLimiterParameters.${key}`);
   assert.deepEqual({...l},before);
  }
 }
 for(const copy of [l.clone(),new api.MixerLimiterParameters(l)]){assert.notEqual(copy,l);assert.deepEqual(copy,l);for(const key of keys)copy[key]=0;assert.deepEqual({...l},{amount:255,attack:255,release:255});}
});
for(const range of ['6.5.x','6.6.x'])test(`${range} fixture Limiter edits preserve independent Mixer/Song ownership and provenance`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;

 m.limiter.amount=128;m.limiter.attack=16;m.limiter.release=64;
 assert.equal(api.display.hex(m.limiter.amount),'80');
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer]){
  assert.notEqual(copy.limiter,m.limiter);assert.deepEqual(copy.limiter,m.limiter);
  for(const key of keys)copy.limiter[key]=0;
  assert.deepEqual({...m.limiter},{amount:128,attack:16,release:64});
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 const prior=m.limiter;m.limiter=prior;assert.notEqual(m.limiter,prior);assert.deepEqual(m.limiter,prior);
 const {mixerFromValues,mixerStateOf}=require('../dist/src/models');
 const unknown=mixerFromValues({...mixerStateOf(m),softClip:{kind:'unknown',value:254},djFilter:{...m.djFilter,type:{value:255,known:false,id:undefined,label:undefined}}});
 unknown.limiter.attack=255;const copy=unknown.clone();
 assert.equal(copy.softClip.value,254);assert.equal(copy.djFilter.type.value,255);assert.equal(copy.limiter.attack,255);
});
