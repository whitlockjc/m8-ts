'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/instruments/FM_DEFAULT.m8i`);
const options=()=>({algorithm:0,operators:Array.from({length:4},(_,i)=>({shape:0,ratio:99-i,ratioFine:i,level:255,feedback:128,modA:0,modB:0})),modValues:[0,128,254,255]});
function independent(a,b){assert.notEqual(a,b);assert.deepEqual(a,b);assert.notEqual(a.operators,b.operators);assert.notEqual(a.modValues,b.modValues);for(let i=0;i<4;i++)assert.notEqual(a.operators[i],b.operators[i]);}
for(const version of ['6.5.x','6.6.x'])test(`${version} FM replacement owns nested operators and validates atomically`,()=>{
 const target=api.readInstrument(bytes(version)),prior=target.parameters,source=new api.FMSynthParameters(options());
 const keys=['metadata','filter','amplifier','mixer','table','modulators','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.parameters=source;const installed=target.parameters;independent(installed,source);assert.notEqual(installed,prior);
 for(let i=0;i<4;i++){source.operators[i].level=0;source.setModValue(i,1);prior.operators[i].ratio=0;assert.equal(installed.operators[i].level,255);assert.equal(installed.operators[i].ratio,99-i)}
 assert.deepEqual([...installed.modValues],[0,128,254,255]);installed.algorithm=1;installed.operators[0].ratio=12;assert.equal(source.algorithm.value,0);assert.equal(source.operators[0].ratio,99);
 const retainedValues=installed.modValues;installed.setModValue(0,12);assert.equal(retainedValues[0],12);
 target.parameters=installed;independent(target.parameters,installed);installed.setModValue(0,13);assert.equal(target.parameters.modValues[0],12);
 const macro=api.readInstrument(fs.readFileSync(`${root}/fixtures/${version}/instruments/MAC_DEFAULT.m8i`));
 for(const value of [null,undefined,{},[],true,1,'parameters',options(),macro.parameters,target.mixer,Object.create(api.FMSynthParameters.prototype)]){
  const current=target.parameters;assert.throws(()=>{target.parameters=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='FMSynth.parameters');assert.equal(target.parameters,current);
 }
 for(const collection of [target.parameters.operators,target.parameters.modValues]){assert.equal(collection.length,4);assert.throws(()=>collection.pop(),TypeError);assert.throws(()=>{collection[0]=collection[1]},TypeError)}
 for(const copy of [target.clone(),fixtureConstruct(api.FMSynth, target)]){independent(copy.parameters,target.parameters);copy.parameters.operators[0].ratio=7;copy.parameters.setModValue(0,0);assert.equal(target.parameters.operators[0].ratio,12);assert.equal(target.parameters.modValues[0],12)}
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} FM replacement preserves unknown enums and ratio outliers in Song copies`,()=>{
 const raw=bytes(version);raw[0x20]=255;
 for(let i=0;i<4;i++){raw[0x21+i]=254;raw[0x25+2*i]=255;raw[0x26+2*i]=254;raw[0x35+i]=253;raw[0x39+i]=252}
 const source=api.readInstrument(raw).parameters;assert.equal(source.algorithm.value,255);
 const songBytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(songBytes);
 const target=song.setInstrument(0,api.readInstrument(bytes(version))),mappings=song.midiMappings,table=target.table;
 target.parameters=source;
 for(const copy of [target,target.clone(),fixtureConstruct(api.FMSynth, target),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
  const p=copy.parameters;independent(p,source);assert.equal(p.algorithm.value,255);assert.equal(p.algorithm.known,false);assert.throws(()=>{p.algorithm=255},api.M8ValidationError);
  for(const op of p.operators){assert.deepEqual([op.shape.value,op.ratio,op.ratioFine,op.modA.value,op.modB.value],[254,255,254,253,252]);assert.equal(op.ratioDisplay,null);for(const [key,value] of [['shape',254],['ratio',255],['ratioFine',254],['modA',253],['modB',252]])assert.throws(()=>{op[key]=value},api.M8ValidationError)}
 }
 assert.throws(()=>new api.FMSynthParameters({...options(),algorithm:255}),api.M8ValidationError);
 const invalid=options();invalid.operators[0].ratio=255;assert.throws(()=>new api.FMSynthParameters(invalid),api.M8ValidationError);
 source.algorithm=0;source.operators[0].ratio=0;assert.equal(target.parameters.algorithm.value,255);assert.equal(target.parameters.operators[0].ratio,255);
 assert.equal(target.table,table);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songBytes);
});
