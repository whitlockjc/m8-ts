'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Scale,ScaleInterval,M8ValidationError,readScale}=require('../dist/src');
const {scaleFromValues,scaleStateOf}=require('../dist/src/models');
const fs=require('node:fs');const {root}=require('../scripts/source.cjs');
test('default construction matches the observed chromatic baseline',()=>{
 const a=new Scale(),b=readScale(fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`));
 for(const key of ['name','tune','intervals','tuneDisplay'])assert.deepEqual(a[key],b[key]);
 assert.equal(a.metadata.source,undefined);assert.equal(a.metadata.schemaVersion,undefined);
 assert.deepEqual(new ScaleInterval(),b.intervals[0]);
});
test('options default only undefined; caller inputs remain detached',()=>{
 const notes=Array.from({length:12},()=>({}));notes[0]={enabled:false,offset:0.25};
 const a=new Scale({name:'',tune:442,intervals:notes});
 assert.equal(a.name,'');assert.equal(scaleStateOf(a).tuningOffsetHz,2);assert.equal(a.intervals[0].enabled,false);
 notes[0].offset=99;assert.equal(a.intervals[0].offset,0.25);
 assert.equal(new Scale({name:undefined,tune:undefined}).name,'CHROMATIC');
 assert.equal(new ScaleInterval({enabled:false,offset:0}).enabled,false);
 for(const options of [null,[],{name:null},{tune:null},{intervals:null},{intervals:[]},{intervals:Array(12)},{intervals:Array(12).fill(undefined)},{enabledNotes:4095},{metadata:{}}])assert.throws(()=>new Scale(options),M8ValidationError);
 for(const options of [null,{enabled:null},{offset:null},{offset:0.001},{display:{}},{offsetHundredths:25}])assert.throws(()=>new ScaleInterval(options),M8ValidationError);
});
test('clone retains provenance and unknown state but owns notes and source byte copies',()=>{
 const input=fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`);
 const original=readScale(input);
 const source=scaleFromValues({...scaleStateOf(original),enabledNotes:scaleStateOf(original).enabledNotes|0xf000,tuningOffsetHz:1e-20,tuningHz:440},original.metadata);
 const copy=source.clone();copy.intervals[0].disable();copy.name='COPY';
 assert.equal(source.intervals[0].enabled,true);assert.notEqual(copy.intervals[0],source.intervals[0]);
 assert.equal(scaleStateOf(copy).enabledNotes&0xf000,0xf000);assert.equal(scaleStateOf(copy).tuningOffsetHz,1e-20);
 assert.deepEqual(copy.metadata,source.metadata);const bytes=copy.metadata.source.bytes;bytes.fill(0);assert.deepEqual(Buffer.from(source.metadata.source.bytes),input);
 const fresh=new Scale(source);assert.equal(fresh.metadata.source,undefined);assert.equal(scaleStateOf(fresh).enabledNotes,scaleStateOf(source).enabledNotes);assert.equal(scaleStateOf(fresh).tuningOffsetHz,1e-20);
 const note=copy.intervals[0].clone();note.offset=0.5;assert.notEqual(note.offset,copy.intervals[0].offset);
});
test('constructor and setter failures share the same error contract',()=>{
 for(const fn of [()=>new ScaleInterval({offset:999}),()=>{new ScaleInterval().offset=999}])assert.throws(fn,e=>e instanceof M8ValidationError&&e.code==='INVALID_VALUE'&&diagnosticLocation(e)==='ScaleInterval.offset');
});

test('invalid offset diagnostics identify the editable field and its units',()=>{
 for(const fn of [()=>new ScaleInterval({offset:999}),()=>{new ScaleInterval().offset=999}]){
  assert.throws(fn,e=>diagnosticLocation(e)==='ScaleInterval.offset' && /-24.*24.*0.01/.test(e.expected));
 }
});
