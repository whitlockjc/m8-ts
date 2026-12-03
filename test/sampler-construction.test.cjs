'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name='SAM_PARAMS',range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
const numeric=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!['sliceLabel','modeAmountLabel'].includes(k)).map(([k,v])=>[k,typeof v==='object' && v!==null && 'value' in v?v.value:v]));
const options=i=>({name:i.name,transpose:i.transpose,tableTick:i.tableTick,eqIndex:i.eqIndex,parameters:numeric(i.parameters),filter:numeric(i.filter),amplifier:numeric(i.amplifier),mixer:{...i.mixer},table:i.table,modulators:i.modulators.map(m=>({destination:m.destination.value,amount:m.amount,parameters:m.parameters}))});
const bad=fn=>assert.throws(fn,api.M8ValidationError);
for(const range of ['6.5.x','6.6.x'])test(`${range} Sampler numeric construction matches fixtures and binds owned components`,()=>{
 const original=read(range==='6.5.x'?'SAM_PARAMS':'SAM_DEFAULT',range),v=options(original),s=fixtureConstruct(api.Sampler, v);
 assert.deepEqual(numeric(s.parameters),numeric(original.parameters));assert.deepEqual(s.filter,original.filter);assert.deepEqual(s.amplifier,original.amplifier);
 assert.equal(s.metadata.source,undefined);assert.equal(s.metadata.schemaVersion,undefined);
 assert.equal(s.table.instrument,s);assert.notEqual(s.table,original.table);assert.notEqual(s.table.rows[0],original.table.rows[0]);
 for(let i=0;i<4;i++){assert.notEqual(s.modulators[i],original.modulators[i]);assert.equal(s.modulators[i].instrument,s);assert.notEqual(s.modulators[i].parameters,original.modulators[i].parameters);}
 v.parameters.start=42;assert.notEqual(s.parameters.start,42);
 s.parameters.start=43;s.filter.cutoff=11;s.amplifier.amount=12;s.mixer.dry=13;s.modulators[0].amount=14;fxs(s.table.rows[0])[0].value=15;
 assert.notEqual(original.parameters.start,43);assert.notEqual(original.filter.cutoff,11);assert.notEqual(original.modulators[0].amount,14);
 assert.deepEqual(Buffer.from(s.clone().metadata.source?.bytes||[]),Buffer.alloc(0));
});
test('existing component objects copy independently and filter context is checked',()=>{
 const original=read('SAM_DEFAULT'),v=options(original);
 const s=fixtureConstruct(api.Sampler, {...v,parameters:original.parameters,filter:original.filter,amplifier:original.amplifier,mixer:original.mixer,modulators:original.modulators});
 for(const k of ['parameters','filter','amplifier','mixer']){assert.notEqual(s[k],original[k]);assert.deepEqual(s[k],original[k]);}
 const wav=read('WAV_PARAMS','6.5.x');wav.filter.type=8;
 bad(()=>fixtureConstruct(api.Sampler, {...v,filter:wav.filter}));
 wav.filter.type=1;assert.equal(fixtureConstruct(api.Sampler, {...v,filter:wav.filter}).filter.type.value,1);
});
test('modulator parameter classes determine all six types without caller type hints',()=>{
 const v=options(read('SAM_DEFAULT'));
 const params=[new api.AHDEnvelopeParameters({attack:0,hold:1,decay:2}),new api.ADSREnvelopeParameters({attack:0,decay:1,sustain:2,release:3}),new api.DrumEnvelopeParameters({peak:0,body:1,decay:2}),new api.LFOParameters({oscillator:0,trigger:0,frequency:1}),new api.TriggerEnvelopeParameters({attack:0,hold:1,decay:2,source:0}),new api.TrackingParameters({source:0,lowestValue:0,highestValue:127})];
 const types=['ahd_env','adsr_env','drum_env','lfo','trig_env','tracking'];
 params.forEach((p,i)=>{const s=fixtureConstruct(api.Sampler, {...v,modulators:Array.from({length:4},()=>({destination:0,amount:7,parameters:p}))});for(const m of s.modulators){assert.equal(m.type,types[i]);assert.equal(m.instrument,s);assert.notEqual(m.parameters,p);}assert.notEqual(s.modulators[0].parameters,s.modulators[1].parameters);});
});
test('foreign modulators resolve destinations in the new Sampler, not the previous owner',()=>{
 const wav=read('WAV_PARAMS','6.5.x'),v=options(read('SAM_DEFAULT'));
 const s=fixtureConstruct(api.Sampler, {...v,modulators:wav.modulators});
 for(let i=0;i<4;i++){assert.equal(s.modulators[i].instrument,s);assert.deepEqual(s.modulators[i].destination,api.Sampler.resolveDestination(wav.modulators[i].destination.value));}
 // Source provenance can preserve a nibble that is unsupported for the receiver.
 const unknown=require('../dist/src/models').instrumentFromValues({...wav,modulators:wav.modulators.map(m=>({...m,destination:require('../dist/src/values').unknownEnum(15)}))},wav.metadata);
 if(!api.Sampler.resolveDestination(15).known)bad(()=>fixtureConstruct(api.Sampler, {...v,modulators:unknown.modulators}));
});
test('new scalar/options values validate and legacy enum/display/raw inputs are rejected',()=>{
 const v=options(read('SAM_DEFAULT'));
 for(const [k,vals] of Object.entries({name:[null,123,'x'.repeat(99),'é'],transpose:[0,1,null,{kind:'unknown',value:2}],tableTick:[-1,256,0.5,'1'],eqIndex:[128,255,-1,0.5,{kind:'unknown',value:255}]}))for(const value of vals)bad(()=>fixtureConstruct(api.Sampler, {...v,[k]:value}));
 for(const extra of [{type:'sampler'},{metadata:{}},{raw:{}},{display:{}}])bad(()=>fixtureConstruct(api.Sampler, {...v,...extra}));
 for(const field of ['playMode','slice'])bad(()=>fixtureConstruct(api.Sampler, {...v,parameters:{...v.parameters,[field]:255}}));
 bad(()=>fixtureConstruct(api.Sampler, {...v,parameters:{...v.parameters,playMode:api.SamplerParameters.resolvePlayMode(0)}}));
 bad(()=>fixtureConstruct(api.Sampler, {...v,filter:{...v.filter,type:8}}));bad(()=>fixtureConstruct(api.Sampler, {...v,amplifier:{...v.amplifier,limit:9}}));
 for(const mods of [[],v.modulators.slice(1),[...v.modulators,v.modulators[0]],Array(4)])bad(()=>fixtureConstruct(api.Sampler, {...v,modulators:mods}));
 for(const extra of [{type:'lfo'},{destination:{}},{parameters:{}},{amount:256}])bad(()=>fixtureConstruct(api.Sampler, {...v,modulators:[{...v.modulators[0],...extra},...v.modulators.slice(1)]}));
});
test('lossless reads, whole copies and component copies retain outliers but plain authoring rejects them',()=>{
 const m=require('../dist/src/models'),values=require('../dist/src/values'),original=read('SAM_DEFAULT');
 const unknown=m.instrumentFromValues({...original,name:null,transpose:{kind:'unknown',value:2},eqIndex:255,parameters:{...Object.fromEntries(Object.entries(original.parameters).filter(([k])=>k!=='sliceLabel')),playMode:values.unknownEnum(255),slice:255},filter:{...original.filter,type:values.unknownEnum(255)},amplifier:{...original.amplifier,limit:values.unknownEnum(255)}},original.metadata);
 for(const s of [unknown,unknown.clone(),fixtureConstruct(api.Sampler, unknown)]){assert.equal(s.name,null);assert.equal(s.transpose.value,2);assert.equal(s.eqIndex,255);assert.equal(s.parameters.slice,255);assert.equal(s.parameters.playMode.value,255);assert.equal(s.filter.type.value,255);assert.equal(s.amplifier.limit.value,255);assert.equal(s.table.instrument,s);}
 assert.deepEqual(unknown.clone().metadata.source.bytes,original.metadata.source.bytes);
 const v=options(original);
 const copied=fixtureConstruct(api.Sampler, {...v,parameters:unknown.parameters,filter:unknown.filter,amplifier:unknown.amplifier});
 assert.equal(copied.parameters.slice,255);assert.equal(copied.filter.type.value,255);assert.equal(copied.amplifier.limit.value,255);
 bad(()=>fixtureConstruct(api.Sampler, {...v,parameters:numeric(unknown.parameters)}));bad(()=>fixtureConstruct(api.Sampler, {...v,filter:numeric(unknown.filter)}));
});
test('Song options accept discriminated numeric Sampler inputs and preserve owned context',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`)),{scale,key,metadata:_sourceMetadata,...rest}=source;
 const instruments=[{type:'sampler',...options(read('SAM_DEFAULT'))},...source.instruments.slice(1)];
 const song=fixtureConstruct(api.Song, {...rest,key:key.value,instruments});assert.ok(song.instruments[0] instanceof api.Sampler);assert.equal(song.instruments[0].table.instrument,song.instruments[0]);assert.equal(song.clone().instruments[0].modulators[0].instrument.type,'sampler');
});
