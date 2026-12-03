'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {macrosynthView}=require('../dist/src/macrosynth');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
const values=()=>({shape:0,timbre:128,color:128,degrade:0,redux:0});
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['MAC_DEFAULT','MAC_PARAMS','MAC_MODS_A','MAC_MODS_B','MAC_TABLE']:['MAC_DEFAULT'])test(`editable Macrosynth ${range} ${name}`,()=>{
 const bytes=bytesFor(name,range), instrument=api.readInstrument(bytes), p=instrument.parameters;
 const expected=macrosynthView(api.parseM8(bytes)).parameters;
 assert.ok(p instanceof api.MacrosynthParameters);assert.deepEqual({...p},expected);
 const original=instrument.metadata.source.bytes;
 p.shape=9;p.timbre=1;p.color=2;p.degrade=3;p.redux=4;
 instrument.name='EDIT';
 const clone=instrument.clone();assert.notEqual(clone.parameters,p);
 clone.parameters.timbre=20;p.redux=30;
 assert.equal(p.timbre,1);assert.equal(clone.parameters.redux,4);
 assert.deepEqual(instrument.metadata.source.bytes,original);assert.deepEqual(clone.metadata.source.bytes,original);
 instrument.parameters=p;assert.notEqual(instrument.parameters,p);assert.deepEqual(instrument.parameters,p);
});
test('shape setters enforce catalog membership and canonical boundary labels',()=>{
 const p=new api.MacrosynthParameters(values());
 for(let value=0;value<256;value++){
  if(value>47){const before=p.shape;assert.throws(()=>{p.shape=value},api.M8ValidationError);assert.deepEqual(p.shape,before);continue;}
  p.shape=value;assert.equal(p.shape.value,value);assert.equal(p.shape.known,value<=47);
  assert.ok(Object.isFrozen(p.shape));
  if(value>47){assert.equal(p.shape.id,undefined);assert.equal(p.shape.label,undefined);}
 }
 for(const [value,label] of [[0,'CSAW'],[1,'MORPH'],[47,'MORSE NOISE']]){p.shape=value;assert.equal(p.shape.label,label);}
 assert.throws(()=>{p.shape.value=0},TypeError);
});
test('constructors and setters validate all fields atomically in JavaScript',()=>{
 const p=new api.MacrosynthParameters(values());
 for(const key of Object.keys(values())){
  for(const value of [undefined,null,-1,256,1.5,NaN,Infinity,'1',true,{}]){
   const before=p.clone();assert.throws(()=>{p[key]=value},api.M8ValidationError);assert.deepEqual(p,before);
   if(value!==undefined)assert.throws(()=>new api.MacrosynthParameters({...values(),[key]:value}),api.M8ValidationError);
  }
  for(const value of [0,key==='shape'?47:255]){p[key]=value;assert.equal(key==='shape'?p[key].value:p[key],value);}
 }
 for(const input of [null,{...values(),extra:1}])assert.throws(()=>new api.MacrosynthParameters(input),api.M8ValidationError);
});
test('parameter inputs, copies and clones own independent state',()=>{
 const input=values(),p=new api.MacrosynthParameters(input);input.timbre=99;assert.equal(p.timbre,128);
 for(const copy of [p.clone(),new api.MacrosynthParameters(p)]){
  copy.timbre=12;assert.equal(p.timbre,128);p.redux=200;assert.equal(copy.redux,0);p.redux=0;
 }
});
test('embedded Macrosynth parameters edit and clone while retaining source bytes',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/DEFAULT.m8s'));
 const raw=bytesFor('MAC_PARAMS');raw[0x20]=255;raw.copy(bytes,80446,14,229);
 const song=api.readSong(bytes), instrument=song.instruments[0], original=instrument.metadata.source.bytes;
 assert.ok(instrument.parameters instanceof api.MacrosynthParameters);
 assert.equal(instrument.parameters.shape.value,255);instrument.parameters.redux=7;
 const copy=instrument.clone();copy.parameters.redux=9;
 assert.equal(instrument.parameters.redux,7);assert.equal(copy.parameters.shape.value,255);
 assert.deepEqual(copy.metadata.source.bytes,original);assert.deepEqual(instrument.metadata.source.bytes,original);
});

for(const range of ['6.5.x','6.6.x'])test(`unknown Macrosynth shapes remain lossless through read/copy paths ${range}`,()=>{
 const bytes=bytesFor('MAC_DEFAULT',range);bytes[0x20]=0xff;
 const i=api.readInstrument(bytes),p=i.parameters,original=i.metadata.source.bytes;
 assert.equal(p.shape.known,false);assert.equal(p.shape.value,255);
 p.timbre=20;assert.throws(()=>{p.shape=255},api.M8ValidationError);
 for(const copy of [p.clone(),new api.MacrosynthParameters(p)]){
  assert.equal(copy.shape.value,255);copy.color=10;assert.notEqual(p.color,10);
 }
 for(const copy of [i.clone(),fixtureConstruct(api.Macrosynth, i)]){
  assert.equal(copy.parameters.shape.value,255);copy.parameters.shape=1;assert.equal(p.shape.value,255);
 }
 assert.throws(()=>fixtureConstruct(api.Macrosynth, {...i}),api.M8ValidationError);
 assert.deepEqual(i.metadata.source.bytes,original);
});
