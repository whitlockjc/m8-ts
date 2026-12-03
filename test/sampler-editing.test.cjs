'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
const defaults=()=>({modeAmount:128,playMode:0,slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''});
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['SAM_PARAMS','SAMS_PARAMS','SAMB_PARAMS']:['SAM_DEFAULT'])test(`editable ${name} ${range}`,()=>{
 const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
 const instrument=api.readInstrument(bytes), p=instrument.parameters, original=instrument.metadata.source.bytes;
 assert.ok(p instanceof api.SamplerParameters);
 const value=p.modeAmount;
 for(const [mode,label] of [[0,'DETUNE'],[8,'DETUNE'],[9,'STEPS'],[11,'STEPS'],[12,'BPM'],[14,'BPM']]) {
  p.playMode=mode;assert.equal(p.playMode.value,mode);assert.equal(p.modeAmountLabel,label);assert.equal(p.modeAmount,value);
 }
 p.modeAmount=7;p.slice=2;p.start=3;p.loopStart=4;p.length=5;p.degrade=6;p.samplePath='/Samples/New.wav';
 instrument.name='EDIT'; // Common validation must accept the edited parameter object.
 assert.equal(p.start,3);assert.equal(p.modeAmount,7);
 const clone=instrument.clone();assert.notEqual(clone.parameters,p);clone.parameters.start=10;
 assert.equal(p.start,3);p.length=15;assert.equal(clone.parameters.length,5);
 assert.deepEqual(instrument.metadata.source.bytes,original);assert.deepEqual(clone.metadata.source.bytes,original);
 instrument.parameters=p;assert.notEqual(instrument.parameters,p);assert.deepEqual(instrument.parameters,p);
 assert.throws(()=>{p.modeAmountLabel='STEPS'},TypeError);
 assert.equal('display' in p,false);
});
test('all playback bytes retain numeric values and derive only known labels',()=>{
 const p=new api.SamplerParameters(defaults());
 for(let code=0;code<=255;code++){
  if(code>14){const before=p.playMode;assert.throws(()=>{p.playMode=code},api.M8ValidationError);assert.deepEqual(p.playMode,before);continue;}
  p.playMode=code;
  assert.equal(p.playMode.value,code);assert.equal(p.playMode.known,code<=14);
  assert.equal(p.modeAmountLabel,code<=8?'DETUNE':code<=11?'STEPS':code<=14?'BPM':null);
  assert.equal(p.modeAmount,128);assert.ok(Object.isFrozen(p.playMode));
 }
});
test('constructor and every setter validate atomically in JavaScript',()=>{
 const p=new api.SamplerParameters(defaults());
 for(const key of ['modeAmount','playMode','slice','start','loopStart','length','degrade']){
  for(const value of [undefined,null,-1,256,1.1,NaN,Infinity,'1',true,{}]){
   const before=p.clone();
   assert.throws(()=>{p[key]=value},api.M8ValidationError);assert.deepEqual(p,before);
   if(value!==undefined)assert.throws(()=>new api.SamplerParameters({...defaults(),[key]:value}),api.M8ValidationError);
  }
  for(const value of [0,key==='playMode'?14:key==='slice'?128:255]){p[key]=value;assert.equal(key==='playMode'?p[key].value:p[key],value);}
 }
 for(const value of [undefined,null,1,{},'a'.repeat(128),'bad\0path','é']){
  const before=p.samplePath;
  assert.throws(()=>{p.samplePath=value},api.M8ValidationError);assert.equal(p.samplePath,before);
  if(value!==undefined)assert.throws(()=>new api.SamplerParameters({...defaults(),samplePath:value}),api.M8ValidationError);
 }
 for(const value of ['', 'a'.repeat(127)]){p.samplePath=value;assert.equal(p.samplePath,value);}
 assert.throws(()=>new api.SamplerParameters({...defaults(),modeAmountLabel:'DETUNE'}),api.M8ValidationError);
 assert.equal(new api.SamplerParameters({}).samplePath,'');
});
test('constructor copies, clones and caller inputs are independent',()=>{
 const input=defaults(), p=new api.SamplerParameters(input);input.start=99;assert.equal(p.start,0);
 for(const copy of [p.clone(),new api.SamplerParameters(p)]){copy.start=12;assert.equal(p.start,0);p.length=200;assert.equal(copy.length,255);p.length=255;}
});
test('embedded Sampler parameters edit and clone without changing source bytes',()=>{
 const song=api.parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/DEFAULT.m8s')));
 const instrument=api.parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/instruments/SAM_PARAMS.m8i')));
 const bytes=Buffer.from(song.bytes);Buffer.from(instrument.bytes).copy(bytes,80446,14,229);
 const loaded=api.readSong(bytes).instruments[0], original=loaded.metadata.source.bytes;
 loaded.parameters.playMode=12;loaded.parameters.modeAmount=99;
 assert.equal(loaded.parameters.modeAmountLabel,'BPM');
 const copy=loaded.clone();copy.parameters.playMode=0;
 assert.equal(loaded.parameters.modeAmountLabel,'BPM');assert.equal(copy.parameters.modeAmount,99);
 assert.deepEqual(loaded.metadata.source.bytes,original);
});


test('slice authoring bounds, labels and atomic rejection',()=>{
 const p=new api.SamplerParameters(defaults());
 for(let slice=0;slice<=128;slice++){
  p.slice=slice;assert.equal(p.sliceLabel,`(${slice})`);
  assert.equal(new api.SamplerParameters({...defaults(),slice}).slice,slice);
 }
 assert.equal(`${api.display.hex(p.slice)} ${p.sliceLabel}`,'80 (128)');
 for(const slice of [129,254,255]){
  assert.throws(()=>new api.SamplerParameters({...defaults(),slice}),api.M8ValidationError);
  assert.throws(()=>{p.slice=slice},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='SamplerParameters.slice');
  assert.equal(p.slice,128);assert.equal(p.sliceLabel,'(128)');
 }
 assert.throws(()=>{p.sliceLabel='wrong'},TypeError);
 assert.throws(()=>new api.SamplerParameters({...defaults(),sliceLabel:'(0)'}),api.M8ValidationError);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} slice outliers survive standalone and embedded hydration and copies`,()=>{
 for(const slice of [129,255]){
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/instruments/${range==='6.5.x'?'SAM_PARAMS':'SAM_DEFAULT'}.m8i`);bytes[0x21]=slice;
  const i=api.readInstrument(bytes),p=i.parameters;assert.equal(p.slice,slice);assert.equal(p.sliceLabel,null);
  for(const copy of [p.clone(),new api.SamplerParameters(p),i.clone().parameters,fixtureConstruct(api.Sampler, i).parameters]){
   assert.equal(copy.slice,slice);copy.start=1;copy.playMode=9;assert.equal(copy.slice,slice);
   assert.throws(()=>{copy.slice=slice},api.M8ValidationError);copy.slice=128;assert.equal(copy.sliceLabel,'(128)');
  }
  assert.deepEqual(i.clone().metadata.source.bytes,i.metadata.source.bytes);
  const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes.copy(songBytes,80446,14,229);
  const song=api.readSong(songBytes);
  for(const copy of [song,song.clone(),fixtureConstruct(api.Song, song)])assert.equal(copy.instruments[0].parameters.slice,slice);
  assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),songBytes);
 }
});
