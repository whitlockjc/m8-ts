'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fmSynthView}=require('../dist/src/fm-synth');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const opValues=()=>({shape:0,ratio:1,ratioFine:0,level:128,feedback:0,modA:0,modB:0});
const values=()=>({algorithm:0,operators:Array.from({length:4},opValues),modValues:[0,0,0,0]});
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`);
const snapshot=p=>({algorithm:p.algorithm,operators:p.operators.map(op=>({...op})),modValues:p.modValues});
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['FM_DEFAULT','FM_PARAMS','FM_MODS_A','FM_MODS_B','FM_TABLE']:['FM_DEFAULT'])test(`editable FM fixture ${range} ${name}`,()=>{
 const bytes=bytesFor(name,range),i=api.readInstrument(bytes),p=i.parameters,original=i.metadata.source.bytes;
 assert.ok(p instanceof api.FMSynthParameters);assert.deepEqual(snapshot(p),fmSynthView(api.parseM8(bytes)).parameters);
 for(const op of p.operators)assert.ok(op instanceof api.FMSynthOperatorParameters);
 if(name==='FM_PARAMS')assert.deepEqual(p.operators.map(op=>op.ratioDisplay),['99.98','97.96','95.94','93.92']);
 p.algorithm=1;p.operators[0].shape=0;p.operators[0].ratio=20;p.operators[0].ratioFine=25;
 p.operators[1].level=10;p.operators[1].feedback=20;p.operators[2].modA=1;p.operators[2].modB=0;p.setModValue(3,99);
 i.name='EDIT';const copy=i.clone();copy.parameters.operators[0].ratio=3;copy.parameters.setModValue(3,5);
 assert.equal(p.operators[0].ratio,20);assert.equal(p.modValues[3],99);assert.equal(p.operators[0].ratioDisplay,'20.25');
 assert.deepEqual(i.metadata.source.bytes,original);assert.deepEqual(copy.metadata.source.bytes,original);
 i.parameters=copy.parameters;assert.notEqual(i.parameters,copy.parameters);assert.deepEqual(i.parameters,copy.parameters);
});
for(const [C,field,resolver,make] of [[api.FMSynthParameters,'algorithm','resolveAlgorithm',values],[api.FMSynthOperatorParameters,'shape','resolveShape',opValues],[api.FMSynthOperatorParameters,'modA','resolveModA',opValues],[api.FMSynthOperatorParameters,'modB','resolveModB',opValues]])test(`${C.name}.${field} authoring and resolution cover every byte`,()=>{
 const p=new C(make());
 for(let code=0;code<256;code++){
  const resolved=C[resolver](code),before=p.clone();if(resolved===null){assert.equal(code,0);p[field]=null;assert.equal(p[field],null);assert.equal(new C({...make(),[field]:0})[field],null);continue;}assert.equal(resolved.value,code);assert.ok(Object.isFrozen(resolved));
  if(resolved.known){p[field]=code;assert.deepEqual(p[field],resolved);assert.deepEqual(new C({...make(),[field]:code})[field],resolved);assert.deepEqual(C[resolver](resolved.id),resolved);assert.deepEqual(C[resolver](resolved.label),resolved);}
  else{assert.throws(()=>{p[field]=code},api.M8ValidationError);assert.deepEqual(p,before);assert.throws(()=>new C({...make(),[field]:code}),api.M8ValidationError);}
 }
 for(const input of [...(['modA','modB'].includes(field)?[]:[null]),undefined,true,{},NaN,Infinity,-1,256,0.5,'no-such-name'])assert.throws(()=>C[resolver](input),api.M8ValidationError);
 for(const input of [...(['modA','modB'].includes(field)?[]:[null]),undefined,true,{},NaN,Infinity,-1,256,0.5,'SIN'])assert.throws(()=>{p[field]=input},api.M8ValidationError);
});
test('numeric editing and collection ownership validate atomically in JavaScript',()=>{
 const input=values(),p=new api.FMSynthParameters(input),op=p.operators[0];input.operators[0].ratio=99;input.modValues[0]=99;
 assert.equal(op.ratio,1);assert.equal(p.modValues[0],0);
 for(const field of ['ratio','ratioFine','level','feedback']){
  for(const bad of [null,undefined,-1,256,0.5,NaN,Infinity,'1',true,{}]){const before=op.clone();assert.throws(()=>{op[field]=bad},api.M8ValidationError);assert.deepEqual(op,before);if(bad!==undefined)assert.throws(()=>new api.FMSynthOperatorParameters({...opValues(),[field]:bad}),api.M8ValidationError);}
  for(const good of [0,field==='ratio'||field==='ratioFine'?99:255]){op[field]=good;assert.equal(op[field],good);}
 }
 assert.equal(op.ratioDisplay,'99.99');op.ratio=99;op.ratioFine=98;assert.equal(op.ratioDisplay,'99.98');
 assert.throws(()=>{op.ratioDisplay='bad'},TypeError);
 for(const index of [-1,4,0.5,'0',null,undefined,NaN]){const before=p.modValues;assert.throws(()=>p.setModValue(index,1),api.M8ValidationError);assert.equal(p.modValues,before);}
 for(const bad of [-1,256,0.5,NaN,Infinity,'1',null,true,undefined]){const before=p.modValues;assert.throws(()=>p.setModValue(0,bad),api.M8ValidationError);assert.equal(p.modValues,before);}
 for(let index=0;index<4;index++)for(const good of [0,255]){p.setModValue(index,good);assert.equal(p.modValues[index],good);}
 const old=p.modValues;p.setModValue(0,2);assert.equal(old,p.modValues);assert.equal(old[0],2);
 for(const array of [p.operators,p.modValues]){assert.throws(()=>array.push(array[0]),TypeError);assert.throws(()=>array.pop(),TypeError);assert.throws(()=>{array.length=0},TypeError);assert.throws(()=>{array[0]=array[1]},TypeError);}
 assert.throws(()=>{p.operators=[]},TypeError);assert.throws(()=>{p.modValues=[]},TypeError);
 for(const key of ['operators','modValues'])for(const list of [[],[0],new Array(4),[null,null,null,null],Array(5).fill(0),'bad'])assert.throws(()=>new api.FMSynthParameters({...values(),[key]:list}),api.M8ValidationError);
 assert.throws(()=>new api.FMSynthParameters({...values(),extra:1}),api.M8ValidationError);
 assert.throws(()=>new api.FMSynthOperatorParameters({...opValues(),extra:1}),api.M8ValidationError);
 for(const copy of [p.clone(),new api.FMSynthParameters(p)]){copy.operators[0].level=1;copy.setModValue(0,3);assert.equal(p.operators[0].level,255);assert.equal(p.modValues[0],2);}
 const shared=opValues(),same=new api.FMSynthParameters({algorithm:0,operators:[shared,shared,shared,shared],modValues:[0,0,0,0]});same.operators[0].level=1;assert.equal(same.operators[1].level,128);
});
for(const range of ['6.5.x','6.6.x'])test(`unknown FM enums survive standalone and embedded reads and copies ${range}`,()=>{
 const bytes=bytesFor('FM_DEFAULT',range);bytes[0x20]=255;bytes[0x21]=254;bytes[0x35]=253;bytes[0x39]=252;
 const i=api.readInstrument(bytes),p=i.parameters,op=p.operators[0];
 assert.equal(p.algorithm.value,255);assert.equal(op.shape.value,254);assert.equal(op.modA.value,253);assert.equal(op.modB.value,252);
 for(const [object,key] of [[p,'algorithm'],[op,'shape'],[op,'modA'],[op,'modB']]){assert.equal(object[key].known,false);assert.throws(()=>{object[key]=object[key].value},api.M8ValidationError);}
 op.level=10;p.setModValue(0,100);i.name='EDIT';
 for(const copy of [p.clone(),new api.FMSynthParameters(p),i.clone().parameters,fixtureConstruct(api.FMSynth, i).parameters]){assert.equal(copy.algorithm.value,255);assert.equal(copy.operators[0].shape.value,254);copy.operators[0].shape=0;assert.equal(op.shape.value,254);}
 const opCopy=new api.FMSynthOperatorParameters(op);assert.equal(opCopy.modA.value,253);opCopy.feedback=3;assert.notEqual(op.feedback,3);
 assert.throws(()=>fixtureConstruct(api.FMSynth, {...i}),api.M8ValidationError);
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes),copy=fixtureConstruct(api.Song, song);copy.instruments[0].parameters.setModValue(0,99);
 assert.equal(song.instruments[0].parameters.algorithm.value,255);assert.equal(copy.instruments[0].parameters.operators[0].modB.value,252);
 assert.deepEqual(i.metadata.source.bytes,new Uint8Array(bytes.subarray(14,229)));
});


test('RATIO and FINE authoring enforce decimal 0–99 atomically',()=>{
 for(const field of ['ratio','ratioFine']){
  const op=new api.FMSynthOperatorParameters(opValues());
  for(let value=0;value<=99;value++){
   op[field]=value;assert.equal(op[field],value);
   assert.equal(new api.FMSynthOperatorParameters({...opValues(),[field]:value})[field],value);
  }
  for(const value of [100,127,254,255,1n,Symbol('bad')]){
   const before=op.clone();assert.throws(()=>{op[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`FMSynthOperatorParameters.${field}`);assert.deepEqual(op,before);
   assert.throws(()=>new api.FMSynthOperatorParameters({...opValues(),[field]:value}),api.M8ValidationError);
   const input=values();input.operators[2][field]=value;assert.throws(()=>new api.FMSynthParameters(input),api.M8ValidationError);
  }
 }
});
for(const range of ['6.5.x','6.6.x'])test(`${range} stored FM ratio outliers survive reads, unrelated edits and copies`,()=>{
 const bytes=bytesFor('FM_DEFAULT',range);
 for(let index=0;index<4;index++){bytes[0x25+2*index]=[100,255,99,0][index];bytes[0x26+2*index]=[99,100,255,0][index];}
 const i=api.readInstrument(bytes),p=i.parameters;
 assert.deepEqual(p.operators.map(op=>op.ratio),[100,255,99,0]);
 assert.deepEqual(p.operators.map(op=>op.ratioFine),[99,100,255,0]);
 for(const copy of [p.clone(),new api.FMSynthParameters(p),i.clone().parameters,fixtureConstruct(api.FMSynth, i).parameters]){
  assert.deepEqual(snapshot(copy),snapshot(p));
  for(let index=0;index<3;index++){
   const op=copy.operators[index];assert.equal(op.ratioDisplay,null);op.level=255;op.feedback=255;op.shape=0;
   assert.equal(op.ratio,p.operators[index].ratio);assert.equal(op.ratioFine,p.operators[index].ratioFine);
   assert.deepEqual(new api.FMSynthOperatorParameters(op),op);assert.deepEqual(op.clone(),op);
  }
  copy.operators[0].ratio=99;assert.equal(copy.operators[0].ratioDisplay,'99.99');assert.equal(p.operators[0].ratio,100);
 }
 i.name='EDIT';assert.equal(p.operators[0].ratio,100);
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes);
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)])assert.deepEqual(snapshot(copy.instruments[0].parameters),snapshot(p));
 assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),songBytes);
 assert.deepEqual(i.clone().metadata.source.bytes,new Uint8Array(bytes.subarray(14,229)));
});
