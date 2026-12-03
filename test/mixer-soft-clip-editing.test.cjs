'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
for(const range of ['6.5.x','6.6.x'])test(`${range} soft clipping edits preserve unknown values, provenance and independent copies`,()=>{
 const original=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 for(const stored of [0,1,254]){
  const bytes=Buffer.from(original);bytes[0xec]=stored;
  const song=api.readSong(bytes),m=song.mixer;
  const expected=stored===254?{kind:'unknown',value:254}:stored===1;
  assert.deepEqual(m.softClip,expected);
  if(stored===254)assert.throws(()=>{m.softClip.value=0},TypeError);
  assert.throws(()=>{m.softClip=true},TypeError);
  m.mix=123;m.ott.time=42;
  assert.deepEqual(m.softClip,expected);
  for(const copy of [m.clone(),new api.Mixer(m),song.clone().mixer]){
   assert.deepEqual(copy.softClip,expected);
   if(stored===254)assert.notEqual(copy.softClip,m.softClip);
   copy.enableSoftClip();copy.enableSoftClip();assert.equal(copy.softClip,true);
   copy.disableSoftClip();copy.disableSoftClip();assert.equal(copy.softClip,false);
   assert.deepEqual(m.softClip,expected);
  }
  const old=m.clone();
  m.enableSoftClip();m.enableSoftClip();assert.equal(m.softClip,true);
  assert.equal(new api.Mixer(m).softClip,true);assert.equal(song.clone().mixer.softClip,true);
  m.disableSoftClip();m.disableSoftClip();assert.equal(m.softClip,false);
  assert.equal(new api.Mixer(m).softClip,false);assert.equal(song.clone().mixer.softClip,false);
  assert.deepEqual(old.softClip,expected);assert.equal(m.mix,123);assert.equal(m.ott.time,42);
  assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 }
});
