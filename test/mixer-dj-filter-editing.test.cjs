'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
test('DJ filter edits validate options atomically and copy independently',()=>{
 const Filter=api.MixerDJFilterParameters,input={type:0,cutoff:128,resonance:0},f=new Filter(input);input.cutoff=1;
 assert.equal(f.cutoff,128);
 for(const key of ['cutoff','resonance']){
  for(const value of [0,255]){f[key]=value;assert.equal(f[key],value);}
  for(const value of [-1,256,1.5,NaN,Infinity,null,undefined,'FF',true,1n,Symbol(),{}]){
   const before={...f};assert.throws(()=>{f[key]=value},api.M8ValidationError);assert.deepEqual({...f},before);
  }
 }
 for(const value of [0,1,2]){f.type=value;assert.deepEqual(f.type,Filter.resolveType(value));assert.ok(f.type.known);}
 for(const value of [-1,3,255,256,1.5,NaN,Infinity,null,undefined,'LOWPASS:HIGHPASS',true,{},Filter.resolveType(0)]){
  const before=f.type;assert.throws(()=>{f.type=value},api.M8ValidationError);assert.equal(f.type,before);
 }
 f.type=Filter.resolveType('LOWPASS:HIGHPASS').value;assert.equal(f.type.value,0);
 assert.throws(()=>{f.type.label='changed'},TypeError);
 for(const copy of [f.clone(),new Filter(f)]){assert.notEqual(copy,f);assert.deepEqual(copy,f);copy.type=2;copy.cutoff=1;copy.resonance=2;assert.equal(f.type.value,0);assert.equal(f.cutoff,255);assert.equal(f.resonance,255);}
});
for(const range of ['6.5.x','6.6.x'])test(`${range} DJ filter preserves unknown stored types through edits and independent Song/Mixer copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 // DJF, RES and TYPE are consecutive stored bytes at E7–E9.
 bytes[0xe9]=255;
 const song=api.readSong(bytes),m=song.mixer,f=m.djFilter;
 assert.equal(f.type.value,255);assert.equal(f.type.known,false);
 f.cutoff=255;f.resonance=255;
 assert.equal(api.display.hex(m.djFilter.cutoff),'FF');
 for(const copy of [f.clone(),new api.MixerDJFilterParameters(f),m.clone().djFilter,new api.Mixer(m).djFilter,song.clone().mixer.djFilter]){
  assert.notEqual(copy,f);assert.equal(copy.type.value,255);assert.equal(copy.type.known,false);
  assert.equal(copy.cutoff,255);assert.equal(copy.resonance,255);
  assert.throws(()=>{copy.type=255},api.M8ValidationError);assert.equal(copy.type.value,255);
  copy.type=2;copy.cutoff=0;copy.resonance=0;assert.equal(f.type.value,255);assert.equal(f.cutoff,255);assert.equal(f.resonance,255);
 }
 m.djFilter=f;assert.notEqual(m.djFilter,f);assert.deepEqual(m.djFilter,f);
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 m.djFilter.type=1;assert.equal(m.djFilter.type.label,'LOWPASS:BANDSTOP');assert.equal(f.type.value,255);assert.equal(song.clone().mixer.djFilter.type.value,1);
});
