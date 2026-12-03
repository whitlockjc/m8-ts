'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ScaleInterval,ChordInterval,M8ValidationError}=require('../dist/src');
for(const C of [ScaleInterval,ChordInterval])test(`${C.name} enablement is read-only with independent idempotent actions`,()=>{
 const options=C===ScaleInterval?{offset:-0.25,enabled:false}:{value:255,enabled:false};
 const interval=new C(options);
 const field=C===ScaleInterval?'offset':'value',original=interval[field];
 assert.equal(Object.getOwnPropertyDescriptor(interval,'enabled').set,undefined);
 for(const value of [true,false,1,null,undefined,'true',{}]){
  assert.throws(()=>{interval.enabled=value},TypeError);
  assert.equal(interval.enabled,false);assert.equal(interval[field],original);
 }
 for(const enabled of [1,null,'true',{}])assert.throws(()=>new C({...options,enabled}),M8ValidationError);
 interval.enable();interval.enable();assert.equal(interval.enabled,true);
 const copy=interval.clone();copy.disable();copy.disable();assert.equal(copy.enabled,false);
 assert.equal(interval.enabled,true);assert.equal(copy[field],original);
 interval.disable();interval.disable();assert.equal(interval.enabled,false);assert.equal(interval[field],original);
});
