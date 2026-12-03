'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const keys=['amount','time','color'];
test('OTT edits accept endpoints, reject invalid values atomically and clone independently',()=>{
 const input={amount:1,time:2,color:3},l=new api.MixerOTTParameters(input);input.amount=99;
 assert.equal(l.amount,1);
 for(const key of keys){for(const value of [0,255]){l[key]=value;assert.equal(l[key],value);}
  const before={...l};
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,1n,Symbol(),{}]){
   assert.throws(()=>{l[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`MixerOTTParameters.${key}`);
   assert.deepEqual({...l},before);
  }
 }
 for(const copy of [l.clone(),new api.MixerOTTParameters(l)]){assert.notEqual(copy,l);assert.deepEqual(copy,l);for(const key of keys)copy[key]=0;assert.equal(l.amount,255);assert.equal(l.time,255);assert.equal(l.color,255);}
});
for(const range of ['6.5.x','6.6.x'])test(`${range} fixture OTT edits preserve independent Mixer/Song ownership and provenance`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),m=song.mixer;

 m.ott.amount=128;m.ott.time=16;m.ott.color=64;
 assert.equal(api.display.hex(m.ott.time),'10');assert.equal(api.display.hex(m.ott.color),'40');assert.equal('display' in m.ott,false);assert.equal(api.display.hex(m.ott.amount),'80');
 for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer]){
  assert.notEqual(copy.ott,m.ott);assert.deepEqual(copy.ott,m.ott);
  for(const key of keys)copy.ott[key]=0;
  assert.equal(m.ott.amount,128);assert.equal(m.ott.time,16);assert.equal(m.ott.color,64);
 }
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 const prior=m.ott;m.ott=prior;assert.notEqual(m.ott,prior);assert.deepEqual(m.ott,prior);
 const {mixerFromValues,mixerStateOf}=require('../dist/src/models');
 const unknown=mixerFromValues({...mixerStateOf(m),softClip:{kind:'unknown',value:254},djFilter:{...m.djFilter,type:{value:255,known:false,id:undefined,label:undefined}}});
 unknown.ott.time=255;const copy=unknown.clone();
 assert.equal(copy.softClip.value,254);assert.equal(copy.djFilter.type.value,255);assert.equal(copy.ott.time,255);
});
