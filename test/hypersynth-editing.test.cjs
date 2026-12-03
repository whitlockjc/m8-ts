'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {hypersynthView}=require('../dist/src/hypersynth');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const stored=require('../dist/src/models').hypersynthStoredValues;
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`);
const input=(shape=0)=>({shape,shift:128,swarm:0,width:0,subosc:128,scaleIndex:0,currentChordIndex:0,chords:Array.from({length:16},()=>({intervals:[6,7,8,9,10,11].map(value=>({value,enabled:true}))}))});
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['HYP_DEFAULT','HYP_PARAMS','HYP_MODS_A','HYP_MODS_B','HYP_TABLE']:['HYP_DEFAULT','HYP_SHAPE','HYP_EMB_A','HYP_EMB_B'])test(`editable Hypersynth ${range} ${name}`,()=>{
 const bytes=bytesFor(name,range),i=api.readInstrument(bytes),p=i.parameters,parsed=api.parseM8(bytes),source=i.metadata.source.bytes;
 assert.ok(p instanceof api.HypersynthParameters);assert.deepEqual({...stored(p),shape:p.shape},hypersynthView(parsed).parameters);
 const current=p.currentChord,bank=p.chords;
 for(const key of ['shift','swarm','width','subosc','scaleIndex']){p[key]=255;assert.equal(p[key],255);}
 if(parsed.schemaVersion==='6.0.1'){assert.equal(p.shape,undefined);assert.throws(()=>{p.shape=0},api.M8ValidationError);}
 else{p.shape=api.HypersynthParameters.resolveShape('SINE ORGAN').value;assert.equal(p.shape.value,11);}
 assert.equal(p.currentChord,current);assert.equal(p.chords,bank);i.name='EDIT';
 for(const copy of [p.clone(),new api.HypersynthParameters(p),i.clone().parameters,fixtureConstruct(api.Hypersynth, i).parameters]){
  assert.deepEqual(copy,p);assert.notEqual(copy.chords,p.chords);assert.notEqual(copy.currentChord,p.currentChord);assert.notEqual(copy.chords[0][0],p.chords[0][0]);
  copy.shift=0;assert.equal(p.shift,255);
  if(parsed.schemaVersion==='6.0.1')assert.throws(()=>{copy.shape=0},api.M8ValidationError);
 }
 assert.deepEqual(i.metadata.source.bytes,source);i.parameters=p;assert.notEqual(i.parameters,p);assert.deepEqual(i.parameters,p);
});
test('constructor layout is explicit, immutable and consistent with shape availability',()=>{
 for(const version of [undefined,null,'6.6.x','6.5.2','6.0.3',0,{}])assert.throws(()=>new api.HypersynthParameters(input(),{schemaVersion: version}),api.M8ValidationError);
 assert.throws(()=>new api.HypersynthParameters(input(0),{schemaVersion: '6.0.1'}),api.M8ValidationError);
 const old=input();old.shape=undefined;
 assert.equal(new api.HypersynthParameters(old,{schemaVersion: '6.0.2'}).shape.value,0);
 const p=new api.HypersynthParameters(old,{schemaVersion: '6.0.1'});assert.throws(()=>{p.shape=0},api.M8ValidationError);
 assert.throws(()=>new api.HypersynthParameters(p,{schemaVersion: '6.0.2'}),api.M8ValidationError);
 assert.equal(new api.HypersynthParameters(p).shape,undefined);
});
test('all shape bytes remain resolvable but only known codes are authorable',()=>{
 const p=new api.HypersynthParameters(input(),{schemaVersion: '6.0.2'});
 for(let value=0;value<256;value++){
  const result=api.HypersynthParameters.resolveShape(value);assert.equal(result.value,value);assert.ok(Object.isFrozen(result));
  if(result.known){p.shape=value;assert.deepEqual(p.shape,result);assert.deepEqual(api.HypersynthParameters.resolveShape(result.id),result);assert.deepEqual(api.HypersynthParameters.resolveShape(result.label),result);assert.equal(new api.HypersynthParameters(input(value),{schemaVersion: '6.0.2'}).shape.value,value);}
  else{const before=p.shape;assert.throws(()=>{p.shape=value},api.M8ValidationError);assert.deepEqual(p.shape,before);assert.throws(()=>new api.HypersynthParameters(input(value),{schemaVersion: '6.0.2'}),api.M8ValidationError);}
 }
 for(const value of [null,undefined,true,{},-1,256,0.5,NaN,Infinity,'SAW'])assert.throws(()=>{p.shape=value},api.M8ValidationError);
 for(const value of ['', 'sAw',' SAW',null,-1,256,0.5])assert.throws(()=>api.HypersynthParameters.resolveShape(value),api.M8ValidationError);
});
test('scalar edits validate atomically and leave independently stored chord state unchanged',()=>{
 const values=input(),p=new api.HypersynthParameters(values,{schemaVersion: '6.0.2'});values.chords[0].intervals[0].value=99;
 assert.equal(stored(p).currentChord.intervals[0],6);assert.equal(p.chords[0][0].value,6);
 for(const key of ['shift','swarm','width','subosc','scaleIndex']){
  for(const value of [null,undefined,-1,256,0.5,NaN,Infinity,true,'1',{}]){
   const before=p.clone();assert.throws(()=>{p[key]=value},api.M8ValidationError);assert.deepEqual(p,before);
   if(value!==undefined)assert.throws(()=>new api.HypersynthParameters({...input(),[key]:value},{schemaVersion: '6.0.2'}),api.M8ValidationError);
  }
  for(const value of [0,255]){p[key]=value;assert.equal(p[key],value);}
 }
 assert.throws(()=>{p.currentChord={index:0,intervals:[0,0,0,0,0,0]}},TypeError);
 assert.throws(()=>{p.currentChord[0]=new api.ChordInterval({value:0,enabled:true})},TypeError);
 assert.throws(()=>{p.chords=[]},TypeError);assert.throws(()=>p.chords.pop(),TypeError);assert.throws(()=>{p.chords[0]=p.chords[1]},TypeError);
 assert.throws(()=>{p.chords[0].enabledIntervals=0},TypeError);assert.throws(()=>{p.chords[0][6]=p.chords[0][0]},TypeError);
 assert.equal(stored(p).currentChord.intervals[0],6);assert.equal(p.chords[0][0].value,6);assert.equal(stored(p).chords[0].enabledIntervals,255);
 for(const chords of [[],Array(15).fill(input().chords[0]),new Array(16),[...input().chords,{enabledIntervals:0,intervals:[0,0,0,0,0,0]}]])assert.throws(()=>new api.HypersynthParameters({...input(),chords},{schemaVersion: '6.0.2'}),api.M8ValidationError);
 for(const currentChord of [{index:0,intervals:[]},{index:256,intervals:[0,0,0,0,0,0]},{index:0,intervals:[0,0,0,0,0,256]}])assert.throws(()=>new api.HypersynthParameters({...input(),currentChord},{schemaVersion: '6.0.2'}),api.M8ValidationError);
 assert.throws(()=>new api.HypersynthParameters({...input(),extra:1},{schemaVersion: '6.0.2'}),api.M8ValidationError);
});
test('unknown 6.0.2 shape remains lossless and unrelated controls remain editable',()=>{
 const bytes=bytesFor('HYP_EMB_B','6.6.x');bytes[0x39]=255;
 const i=api.readInstrument(bytes),p=i.parameters,source=i.metadata.source.bytes;
 assert.equal(p.shape.known,false);assert.equal(p.shape.value,255);assert.throws(()=>{p.shape=255},api.M8ValidationError);
 p.shift=10;p.scaleIndex=255;i.name='EDIT';
 for(const copy of [p.clone(),new api.HypersynthParameters(p),i.clone().parameters,fixtureConstruct(api.Hypersynth, i).parameters]){assert.equal(copy.shape.value,255);copy.shape=0;assert.equal(p.shape.value,255);}
 const {type,metadata,...options}=i;assert.equal(fixtureConstruct(api.Hypersynth, options).parameters.shape.value,255);assert.deepEqual(i.metadata.source.bytes,source);
});
for(const range of ['6.5.x','6.6.x'])test(`embedded Hypersynth retains version-aware shape and readonly chords ${range}`,()=>{
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),instrument=bytesFor('HYP_DEFAULT',range);
 if(range==='6.6.x')instrument[0x39]=254;
 instrument.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes),p=song.instruments[0].parameters,copy=fixtureConstruct(api.Song, song);
 assert.ok(p instanceof api.HypersynthParameters);p.shift=77;assert.notEqual(copy.instruments[0].parameters.shift,77);
 assert.notEqual(p.chords,copy.instruments[0].parameters.chords);
 if(range==='6.5.x'){assert.equal(p.shape,undefined);assert.throws(()=>{copy.instruments[0].parameters.shape=0},api.M8ValidationError);}
 else{assert.equal(p.shape.value,254);assert.equal(copy.instruments[0].parameters.shape.value,254);}
});
