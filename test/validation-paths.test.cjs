'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const api = require('../dist/src');
const fs=require('node:fs'),{root}=require('../scripts/source.cjs');
const song=()=>api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`));
const capture = fn => {try {fn();} catch(e) {assert.ok(e instanceof api.M8ValidationError);return e;}assert.fail('Expected validation error');};
test('structured paths are independently copied and immutable, with standard causes',()=>{
 const path=['instruments',0,'parameters','slice'],cause=new Error('original');
 const e=new api.M8ValidationError('Song',path,'an integer 0–128',{cause});
 path[0]='changed';assert.deepEqual(e.path,['instruments',0,'parameters','slice']);
 assert.equal(e.context,'Song');assert.equal(e.cause,cause);assert.equal(e.expected,'an integer 0–128');
 assert.equal(e.message,'Song.instruments[0].parameters.slice: expected an integer 0–128');
 assert.throws(()=>e.path.push('other'),TypeError);assert.throws(()=>{e.path=[]},TypeError);
 for(const bad of ['name',[null],[-1],[NaN],Array(1)]) assert.throws(()=>new api.M8ValidationError('Scale',bad,'valid'),TypeError);
});
test('constructor paths preserve literal property names and root failures',()=>{
 for(const key of ['a.b','rows[3]','a"b','','clone','resolveValue']) {
  const e=capture(()=>new api.Scale({[key]:1}));assert.equal(e.context,'Scale');assert.deepEqual(e.path,[key]);
 }
 const e=capture(()=>new api.Scale(null));assert.equal(e.context,'Scale');assert.deepEqual(e.path,[]);
});
test('nested options errors have public paths and retain child causes',()=>{
 const intervals=Array.from({length:12},()=>({offset:0}));intervals[3]={offset:25};
 const e=capture(()=>new api.Scale({intervals}));
 assert.equal(e.context,'Scale');assert.deepEqual(e.path,['intervals',3,'offset']);
 assert.equal(e.cause.context,'ScaleInterval');assert.deepEqual(e.cause.path,['offset']);assert.equal(e.expected,e.cause.expected);
 assert.equal(e.path.reduce((value,key)=>value[key],{intervals}),25);
 const {type,metadata,...sampler}=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/SAM_DEFAULT.m8i`));
 const s=capture(()=>fixtureConstruct(api.Sampler, {...sampler,parameters:Object.fromEntries(Object.entries(sampler.parameters).filter(([k])=>!['sliceLabel','modeAmountLabel'].includes(k)).map(([k,v])=>[k,k==='slice'?129:v && typeof v==='object' && 'value' in v?v.value:v]))}));
 assert.equal(s.context,'Sampler');assert.deepEqual(s.path,['parameters','slice']);assert.equal(s.cause.context,'SamplerParameters');
});
test('numbered tracks, metadata, reader arguments, and clone receivers have explicit roots',()=>{
 const e=capture(()=>new api.Mixer({...song().mixer,tracks:{...song().mixer.tracks,1:{volume:256}}}));
 assert.equal(e.context,'Mixer');assert.deepEqual(e.path,['tracks',1,'volume']);
 const reader=capture(()=>api.readSong([]));assert.equal(reader.context,'readSong');assert.deepEqual(reader.path,['input']);
 const clone=capture(()=>api.Scale.prototype.clone.call({}));assert.equal(clone.context,'Scale.clone');assert.deepEqual(clone.path,[]);
});
test('invalid edits remain atomic and caller exceptions remain unchanged',()=>{
 const scale=new api.Scale(),before=scale.tune;
 const e=capture(()=>{scale.tune=461});assert.equal(e.context,'Scale');assert.deepEqual(e.path,['tune']);assert.equal(scale.tune,before);
 const cause=new Error('caller getter');assert.throws(()=>new api.Scale({get name(){throw cause}}),e=>e===cause);
});
test('Song nested mappings retain the offending field and correction guidance',()=>{
 const source=song();const {scale,key,metadata,...base}=source;
 const midiMappings=[...source.midiMappings];
 midiMappings[0]={channel:1,control:1,range:{minimum:-1,maximum:127},destination:{group:5,index:0,parameter:9}};
 const e=capture(()=>fixtureConstruct(api.Song, {...base,key:key.value,midiMappings}));
 assert.equal(e.context,'Song');assert.deepEqual(e.path,['midiMappings',0,'range','minimum']);
 assert.equal(e.cause.context,'MIDIMapping');assert.deepEqual(e.cause.path,['range','minimum']);
 assert.equal(e.expected,e.cause.expected);assert.ok(!e.expected.includes('expected'));
});
test('metadata paths use the public class context',()=>{
 const theme=api.readTheme(fs.readFileSync(`${root}/fixtures/6.5.x/themes/DEFAULT.m8t`));
 const e=capture(()=>require('../dist/src/models').themeFromValues(theme, {source:{bytes:[]}}));
 assert.equal(e.context,'Theme');assert.deepEqual(e.path,['metadata','source','bytes']);
});
