'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const owner=()=>api.readInstrument(fs.readFileSync(root+'/fixtures/6.5.x/instruments/SAM_DEFAULT.m8i'));
const variants=[['AHDEnvelope',{attack:0,hold:0,decay:128}],['ADSREnvelope',{attack:0,decay:0,sustain:255,release:0}],['DrumEnvelope',{peak:0,body:0,decay:0}],['LFO',{oscillator:0,trigger:0,frequency:16}],['TriggerEnvelope',{attack:0,hold:0,decay:0,source:255}],['Tracking',{source:0,lowestValue:0,highestValue:127}]];
function extras(value){return ['raw','schemaVersion','metadata','type','typo','constructor','toString','__proto__',Symbol('extra')].flatMap(key=>[true,false].map(enumerable=>Object.defineProperty({...value},key,{value:0,enumerable})));}
const rejected=(fn,path)=>assert.throws(fn,e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).startsWith(path));
for(const [name,parameters] of variants)test(`${name} rejects extra authoring fields at both levels`,()=>{
 const instrument=owner(),input={destination:0,amount:128,parameters};
 for(const bad of extras(input))rejected(()=>new api[name](bad,instrument),name+'.');
 for(const bad of extras(parameters))rejected(()=>new api[name]({...input,parameters:bad},instrument),name+'.parameters.');
 const value=new api[name](input,instrument),copy=value.clone();assert.notEqual(copy.parameters,value.parameters);assert.equal(copy.amount,128);
});
for(const [name,input] of [['Scale',{}],['ScaleInterval',{}],['Color',{r:1,g:2,b:3}],['FX',{command:255,value:0}],['AHDEnvelopeParameters',{attack:0,hold:0,decay:0}],['MixerTrack',{volume:0}]])test(`${name} checks all own option keys`,()=>{
 for(const bad of extras(input))rejected(()=>new api[name](bad),name+'.');
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Song has a strict authoring boundary separate from copying`,()=>{
 const bytes=fs.readFileSync(root+`/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes);
 const {scale,key,metadata,...fields}=song,options={...fields,key:key.value};
 for(const bad of extras(options))rejected(()=>fixtureConstruct(api.Song, bad),'Song.');
 for(const bad of extras({mode:'chain_length'}))rejected(()=>fixtureConstruct(api.Song, {...options,liveQuantize:bad}),'Song.liveQuantize.');
 rejected(()=>fixtureConstruct(api.Song, {...options,liveQuantize:{mode:'chain_length',steps:1}}),'Song.liveQuantize');
 const authored=new api.Song(options,{schemaVersion:metadata.schemaVersion}),copy=song.clone();
 assert.equal(authored.metadata.source,undefined);assert.deepEqual(Buffer.from(copy.metadata.source.bytes),bytes);
 assert.notEqual(copy.scales[0],song.scales[0]);assert.equal(fixtureConstruct(api.Song, song).metadata.source,undefined);
});

test('modulator validation consumes a single detached parameter snapshot',()=>{
 let reads=0;const instrument=owner();
 const mod=new api.AHDEnvelope({destination:0,amount:128,parameters:{get attack(){return ++reads===1?10:999},hold:0,decay:0}},instrument);
 assert.equal(reads,1);assert.equal(mod.parameters.attack,10);
});
