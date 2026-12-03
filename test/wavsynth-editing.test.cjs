'use strict';
const {wavsynthView}=require('../dist/src/wavsynth');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
const values=()=>({shape:0,size:32,mult:0,warp:0,scan:0});
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['WAV_DEFAULT','WAV_PARAMS','WAV_MODS_A','WAV_MODS_B','WAV_TABLE']:['WAV_DEFAULT'])test(`editable Wavsynth ${range} ${name}`,()=>{
 const bytes=bytesFor(name,range), instrument=api.readInstrument(bytes), p=instrument.parameters;
 const expected=wavsynthView(api.parseM8(bytes)).parameters;
 assert.ok(p instanceof api.WavsynthParameters);assert.deepEqual({...p},expected);
 const original=instrument.metadata.source.bytes;
 p.shape=9;p.size=1;p.mult=2;p.warp=3;p.scan=4;
 instrument.name='EDIT';
 const clone=instrument.clone();assert.notEqual(clone.parameters,p);
 clone.parameters.size=20;p.scan=30;
 assert.equal(p.size,1);assert.equal(clone.parameters.scan,4);
 assert.deepEqual(instrument.metadata.source.bytes,original);assert.deepEqual(clone.metadata.source.bytes,original);
 instrument.parameters=p;assert.notEqual(instrument.parameters,p);assert.deepEqual(instrument.parameters,p);
});
test('shape edits preserve every byte and canonical boundary labels',()=>{
 const p=new api.WavsynthParameters(values());
 for(let value=0;value<256;value++){
  if(value>69){const before=p.shape;assert.throws(()=>{p.shape=value},api.M8ValidationError);assert.deepEqual(p.shape,before);continue;}
  p.shape=value;assert.equal(p.shape.value,value);assert.equal(p.shape.known,value<=69);
  assert.ok(Object.isFrozen(p.shape));
  if(value>69){assert.equal(p.shape.id,undefined);assert.equal(p.shape.label,undefined);}
 }
 for(const [value,label] of [[8,'NOISE'],[9,'WT-OSC:CRUSH'],[69,'WT-VOX:VOXSYNTH']]){p.shape=value;assert.equal(p.shape.label,label);}
 assert.throws(()=>{p.shape.value=0},TypeError);
});
test('constructors and setters validate all fields atomically in JavaScript',()=>{
 const p=new api.WavsynthParameters(values());
 for(const key of Object.keys(values())){
  for(const value of [undefined,null,-1,256,1.5,NaN,Infinity,'1',true,{}]){
   const before=p.clone();assert.throws(()=>{p[key]=value},api.M8ValidationError);assert.deepEqual(p,before);
   if(value!==undefined)assert.throws(()=>new api.WavsynthParameters({...values(),[key]:value}),api.M8ValidationError);
  }
  for(const value of [0,key==='shape'?69:255]){p[key]=value;assert.equal(key==='shape'?p[key].value:p[key],value);}
 }
 for(const input of [null,{...values(),extra:1}])assert.throws(()=>new api.WavsynthParameters(input),api.M8ValidationError);
});
test('parameter inputs, copies and clones own independent state',()=>{
 const input=values(),p=new api.WavsynthParameters(input);input.size=99;assert.equal(p.size,32);
 for(const copy of [p.clone(),new api.WavsynthParameters(p)]){
  copy.size=12;assert.equal(p.size,32);p.scan=200;assert.equal(copy.scan,0);p.scan=0;
 }
});
test('embedded Wavsynth parameters edit and clone while retaining source bytes',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/DEFAULT.m8s'));
 const raw=bytesFor('WAV_PARAMS');raw[0x20]=255;raw.copy(bytes,80446,14,229);
 const song=api.readSong(bytes), instrument=song.instruments[0], original=instrument.metadata.source.bytes;
 assert.ok(instrument.parameters instanceof api.WavsynthParameters);
 assert.equal(instrument.parameters.shape.value,255);instrument.parameters.scan=7;
 const copy=instrument.clone();copy.parameters.scan=9;
 assert.equal(instrument.parameters.scan,7);assert.equal(copy.parameters.shape.value,255);
 assert.deepEqual(copy.metadata.source.bytes,original);assert.deepEqual(instrument.metadata.source.bytes,original);
});
