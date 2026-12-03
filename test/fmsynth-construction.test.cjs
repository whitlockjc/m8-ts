'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
const numeric=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v==='object'&&v!==null&&'value' in v?v.value:v]));
const options=i=>({name:i.name,transpose:i.transpose,tableTick:i.tableTick,eqIndex:i.eqIndex,parameters:{algorithm:i.parameters.algorithm.value,operators:i.parameters.operators.map(numeric),modValues:[...i.parameters.modValues]},filter:numeric(i.filter),amplifier:numeric(i.amplifier),mixer:{...i.mixer},table:i.table,modulators:i.modulators.map(m=>({destination:m.destination.value,amount:m.amount,parameters:m.parameters}))});
const bad=fn=>assert.throws(fn,api.M8ValidationError);
for(const [range,name] of [['6.5.x','FM_PARAMS'],['6.6.x','FM_DEFAULT']])test(`${range} FMSynth construction reproduces fixture fields with independent ownership`,()=>{
 const original=read(name,range),v=options(original),w=fixtureConstruct(api.FMSynth, v);
 for(const field of ['parameters','filter','amplifier','mixer']){assert.deepEqual(w[field],original[field]);assert.notEqual(w[field],original[field]);}
 assert.equal(w.table.instrument,w);assert.notEqual(w.table.rows[0],original.table.rows[0]);
 for(let i=0;i<4;i++){assert.equal(w.modulators[i].instrument,w);assert.notEqual(w.modulators[i].parameters,original.modulators[i].parameters);}
 v.parameters.operators[0].level=37;assert.notEqual(w.parameters.operators[0].level,37);w.parameters.operators[0].level=38;assert.notEqual(original.parameters.operators[0].level,38);
 assert.notEqual(w.parameters.operators[0],original.parameters.operators[0]);w.parameters.setModValue(0,39);assert.notEqual(original.parameters.modValues[0],39);
 fxs(w.table.rows[0])[0].value=39;assert.notEqual(fxs(original.table.rows[0])[0].value,39);
 const copy=w.clone();assert.equal(copy.table.instrument,copy);assert.equal(copy.modulators[0].instrument,copy);assert.notEqual(copy.parameters,w.parameters);
 assert.equal(w.metadata.source,undefined);assert.deepEqual(original.clone().metadata.source.bytes,original.metadata.source.bytes);
});
test('FMSynth components use FMSynth filter and destination catalogs',()=>{
 const original=read('FM_DEFAULT'),v=options(original);
 for(let type=0;type<=7;type++)assert.equal(fixtureConstruct(api.FMSynth, {...v,filter:{...v.filter,type}}).filter.type.value,type);
 for(let algorithm=0;algorithm<=11;algorithm++)assert.equal(fixtureConstruct(api.FMSynth, {...v,parameters:{...v.parameters,algorithm}}).parameters.algorithm.value,algorithm);
 const wave=read('WAV_DEFAULT');wave.filter.type=8;
 bad(()=>fixtureConstruct(api.FMSynth, {...v,filter:wave.filter}));
 const sampler=read('SAM_DEFAULT');
 const w=fixtureConstruct(api.FMSynth, {...v,parameters:original.parameters,amplifier:original.amplifier,mixer:original.mixer,filter:sampler.filter,modulators:sampler.modulators});
 for(let i=0;i<4;i++){assert.equal(w.modulators[i].instrument,w);assert.deepEqual(w.modulators[i].destination,api.FMSynth.resolveDestination(sampler.modulators[i].destination.value));}
 assert.notEqual(w.filter,sampler.filter);assert.notEqual(w.parameters,original.parameters);
 const lfo=new api.LFOParameters({oscillator:0,trigger:0,frequency:12});
 const withLFO=fixtureConstruct(api.FMSynth, {...v,modulators:Array.from({length:4},()=>({destination:api.FMSynth.resolveDestination('MOD 1').value,amount:255,parameters:lfo}))});
 assert.ok(withLFO.modulators[0] instanceof api.LFO);assert.equal(withLFO.modulators[0].destination.label,'MOD 1');
 withLFO.modulators[0].parameters.frequency=13;assert.equal(lfo.frequency,12);assert.equal(withLFO.modulators[1].parameters.frequency,12);
});
test('plain FMSynth authoring rejects invalid values and storage/display wrappers',()=>{
 const v=options(read('FM_DEFAULT'));
 for(const algorithm of [-1,12,255,'0',null,api.FMSynthParameters.resolveAlgorithm(0)])bad(()=>fixtureConstruct(api.FMSynth, {...v,parameters:{...v.parameters,algorithm}}));
 for(const field of ['ratio','ratioFine'])for(const value of [-1,100,255,0.5,NaN,'0',null])bad(()=>fixtureConstruct(api.FMSynth, {...v,parameters:{...v.parameters,operators:[{...v.parameters.operators[0],[field]:value},...v.parameters.operators.slice(1)]}}));
 for(const field of ['operators','modValues'])for(const values of [[],Array(4),v.parameters[field].slice(1),[...v.parameters[field],v.parameters[field][0]]])bad(()=>fixtureConstruct(api.FMSynth, {...v,parameters:{...v.parameters,[field]:values}}));
 for(const [field,value] of [['name',null],['name','é'],['name','x'.repeat(99)],['transpose',1],['transpose',{kind:'unknown',value:2}],['eqIndex',128],['tableTick',256]])bad(()=>fixtureConstruct(api.FMSynth, {...v,[field]:value}));
 for(const extra of [{type:'fm_synth'},{metadata:{}},{raw:{}},{display:{}}])bad(()=>fixtureConstruct(api.FMSynth, {...v,...extra}));
 bad(()=>fixtureConstruct(api.FMSynth, {...v,filter:{...v.filter,type:8}}));bad(()=>fixtureConstruct(api.FMSynth, {...v,amplifier:{...v.amplifier,limit:9}}));
 for(const modulators of [Array(4),[],v.modulators.slice(1),[...v.modulators,v.modulators[0]],[{destination:0,amount:0,parameters:{}},...v.modulators.slice(1)]])bad(()=>fixtureConstruct(api.FMSynth, {...v,modulators}));
 bad(()=>fixtureConstruct(api.FMSynth, {...v,parameters:read('SAM_DEFAULT').parameters}));
});
test('FMSynth stored outliers survive hydration, whole copies and component copies',()=>{
 const original=read('FM_DEFAULT'),m=require('../dist/src/models'),{unknownEnum}=require('../dist/src/values');
 const unknown=m.instrumentFromValues({...original,name:null,transpose:{kind:'unknown',value:2},eqIndex:255,parameters:{...original.parameters,algorithm:unknownEnum(255),operators:original.parameters.operators.map(o=>({...o,shape:unknownEnum(255),ratio:255,ratioFine:255,modA:unknownEnum(255)}))},filter:{...original.filter,type:unknownEnum(255)},amplifier:{...original.amplifier,limit:unknownEnum(255)}},original.metadata);
 for(const w of [unknown,unknown.clone(),fixtureConstruct(api.FMSynth, unknown)]){assert.equal(w.name,null);assert.equal(w.transpose.value,2);assert.equal(w.eqIndex,255);assert.equal(w.parameters.algorithm.value,255);assert.equal(w.parameters.operators[0].ratio,255);assert.equal(w.parameters.operators[0].shape.value,255);assert.equal(w.filter.type.value,255);assert.equal(w.amplifier.limit.value,255);assert.equal(w.modulators[0].instrument,w);}
 const v=options(original),copy=fixtureConstruct(api.FMSynth, {...v,parameters:unknown.parameters,filter:unknown.filter,amplifier:unknown.amplifier});
 assert.equal(copy.parameters.algorithm.value,255);assert.equal(copy.filter.type.value,255);assert.equal(copy.amplifier.limit.value,255);
 bad(()=>fixtureConstruct(api.FMSynth, {...v,parameters:{algorithm:255,operators:unknown.parameters.operators.map(numeric),modValues:[...unknown.parameters.modValues]}}));bad(()=>fixtureConstruct(api.FMSynth, {...v,filter:numeric(unknown.filter)}));
 assert.deepEqual(unknown.clone().metadata.source.bytes,original.metadata.source.bytes);assert.equal(fixtureConstruct(api.FMSynth, unknown).metadata.source,undefined);
});
test('numeric FMSynth Song inputs copy independently and mappings use the owned instance',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_FM_A.m8s`)),{scale,key,metadata:_sourceMetadata,...rest}=source;
 const song=fixtureConstruct(api.Song, {...rest,key:key.value,instruments:[{type:'fm_synth',...options(read('FM_DEFAULT'))},...source.instruments.slice(1)]});
 assert.ok(song.instruments[0] instanceof api.FMSynth);assert.equal(song.instruments[0].table.instrument,song.instruments[0]);
 assert.equal(song.midiMappings[0].destination.label,'I00:MOD1');assert.equal(song.clone().instruments[0].modulators[0].instrument.type,'fm_synth');
});
test('FMSynth construction reads each caller parameter getter once',()=>{
 const v=options(read('FM_DEFAULT'));let reads=0;
 const w=fixtureConstruct(api.FMSynth, {...v,parameters:{...v.parameters,get algorithm(){return ++reads===1?5:999;}}});assert.equal(reads,1);assert.equal(w.parameters.algorithm.value,5);
});
