'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../dist/src');
const manifest=require('../scripts/public-exports.json');
test('constructor options naming retains distinct interval defaults and validation',()=>{
 const scaleInterval=new api.ScaleInterval();
 assert.equal(scaleInterval.enabled,true);assert.equal(scaleInterval.offset,0);
 scaleInterval.offset=-0.25;
 const chordInterval=new api.ChordInterval({value:7,enabled:true});
 assert.equal(new api.ChordInterval({}).value,0);
 assert.equal(new api.ChordInterval({value:7}).enabled,true);
 assert.throws(()=>new api.ScaleInterval({value:7,enabled:true}),api.M8ValidationError);
 assert.throws(()=>new api.ChordInterval({offset:0.25,enabled:true}),api.M8ValidationError);
 const copy=scaleInterval.clone();copy.offset=1;
 assert.equal(scaleInterval.offset,-0.25);assert.ok(copy instanceof api.ScaleInterval);
 const chordCopy=chordInterval.clone();chordCopy.disable();assert.equal(chordInterval.enabled,true);
 assert.equal(api.Note,undefined);
 assert.ok(new api.Scale().intervals.every(interval=>interval instanceof api.ScaleInterval));
});
test('public Values suffix is reserved for non-constructor data shapes',()=>{
 assert.deepEqual(manifest.types.filter(name=>name.endsWith('Values')),['HSVValues']);
 assert.ok(manifest.types.includes('ScaleIntervalOptions'));
 assert.ok(manifest.types.includes('ChordIntervalOptions'));
});
