'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {hypersynthStoredValues:stored}=require('../dist/src/models');
const load=(name,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
test('interval actions preserve values and independent clone state',()=>{
 for(const original of [new api.ScaleInterval({offset:-0.25,enabled:false}),new api.ChordInterval({value:255,enabled:false})]){
  const copy=original.clone();
  copy.enable();copy.enable();assert.equal(copy.enabled,true);assert.equal(original.enabled,false);
  copy.disable();copy.disable();assert.equal(copy.enabled,false);assert.deepEqual(copy,original);
 }
});
test('chord enable action matches C fixture and preserves hidden bits and current record',()=>{
 const b=load('HYP_CHORD_B'),c=load('HYP_CHORD_C');
 const copy=b.clone(),before=stored(copy.parameters),source=copy.metadata.source.bytes;
 copy.parameters.chords[0][0].enable();copy.parameters.chords[0][0].enable();
 assert.deepEqual(stored(copy.parameters),stored(c.parameters));
 assert.deepEqual(stored(b.parameters),before);
 copy.parameters.chords[0][0].disable();copy.parameters.chords[0][0].disable();
 assert.deepEqual(stored(copy.parameters),before);assert.deepEqual(copy.metadata.source.bytes,source);
});
for(const range of ['6.5.x','6.6.x'])for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT','MID'])test(`${range} ${prefix} transpose actions are independent and idempotent`,()=>{
 const original=load(`${prefix}_DEFAULT`,range),copy=original.clone();
 const before=JSON.stringify(original),source=copy.metadata.source.bytes;
 copy.enableTranspose();copy.enableTranspose();assert.equal(copy.transpose,true);
 copy.disableTranspose();copy.disableTranspose();assert.equal(copy.transpose,false);
 assert.equal(JSON.stringify(original),before);assert.deepEqual(copy.metadata.source.bytes,source);
 const {transpose:oldValue,...oldFields}=original;const {transpose:newValue,...newFields}=copy;
 assert.deepEqual(newFields,oldFields);
});
test('unknown transpose survives cloning until explicitly changed; NONE rejects actions',()=>{
 const input=load('SAM_DEFAULT');
 const original=require('../dist/src/models').instrumentFromValues({...input,transpose:{kind:'unknown',value:2}},input.metadata);
 const copy=original.clone();assert.deepEqual(copy.transpose,original.transpose);
 copy.enableTranspose();assert.equal(copy.transpose,true);assert.deepEqual(original.transpose,{kind:'unknown',value:2});
 const none=load('NONE_DEFAULT'),before=JSON.stringify(none);
 for(const action of ['enableTranspose','disableTranspose'])assert.throws(()=>none[action](),api.M8ValidationError);
 assert.equal(JSON.stringify(none),before);
});
