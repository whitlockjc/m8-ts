'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=range=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/NONE_DEFAULT.m8i`));
const unsupported=['transpose','tableTick','eqIndex','modulators','table','filter','amplifier','mixer'];
for(const range of ['6.5.x','6.6.x'])test(`None ${range} explicit construction and lossless copies`,()=>{
 const original=load(range),fresh=fixtureConstruct(api.None, {name:original.name}),copy=fixtureConstruct(api.None, original),clone=original.clone();
 for(const n of [original,fresh,copy,clone]){assert.equal(n.type,'none');assert.equal(n.name,original.name);for(const key of unsupported)assert.equal(n[key],null);assert.throws(()=>{n.name='EDIT';},TypeError);}
 assert.equal(fresh.metadata.source,undefined);assert.equal(copy.metadata.source,undefined);
 assert.deepEqual(clone.metadata.source.bytes,original.metadata.source.bytes);assert.equal(clone.metadata.schemaVersion,original.metadata.schemaVersion);
 const exposed=clone.metadata.source.bytes;exposed.fill(0);assert.deepEqual(clone.metadata.source.bytes,original.metadata.source.bytes);
});
test('None rejects missing, malformed and unsupported authoring inputs',()=>{
 const bad=fn=>assert.throws(fn,api.M8ValidationError);
 for(const name of [null,0,'é','x'.repeat(99),'a\0b'])bad(()=>fixtureConstruct(api.None, {name}));
 for(const v of [null,[],{name:'NONE',type:'none'},{name:'NONE',metadata:{}},{name:'NONE',raw:{}}])bad(()=>fixtureConstruct(api.None, v));
 for(const key of unsupported)bad(()=>fixtureConstruct(api.None, {name:'NONE',[key]:null}));
 assert.equal(fixtureConstruct(api.None, {name:''}).name,'');
});
test('None hydration and clones preserve an uninterpreted name and original bytes',()=>{
 const original=load('6.6.x'),m=require('../dist/src/models');
 const n=m.instrumentFromValues({type:'none',name:null},original.metadata);
 for(const copy of [n,n.clone(),fixtureConstruct(api.None, n)])assert.equal(copy.name,null);
 assert.deepEqual(n.clone().metadata.source.bytes,original.metadata.source.bytes);
 assert.throws(()=>fixtureConstruct(api.None, {name:null}),api.M8ValidationError);
});
test('Song accepts explicit None inputs without creating editable components',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`));
 const {scale,key,metadata:_sourceMetadata,...values}=source;
 const song=fixtureConstruct(api.Song, {...values,key:key.value,instruments:[{type:'none',name:'EMPTY'},...source.instruments.slice(1)]});
 assert.ok(song.instruments[0] instanceof api.None);assert.equal(song.instruments[0].name,'EMPTY');assert.equal(song.instruments[0].table,null);
 assert.notEqual(song.clone().instruments[0],song.instruments[0]);
});
