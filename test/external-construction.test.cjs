'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
const numeric=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v==='object'&&v!==null&&'value' in v?v.value:v]));
const options=i=>({name:i.name,transpose:i.transpose,tableTick:i.tableTick,eqIndex:i.eqIndex,parameters:{input:i.parameters.input.value,port:i.parameters.port.value,channel:i.parameters.channel,bank:i.parameters.bank,programChange:i.parameters.programChange,...Object.fromEntries(['cca','ccb','ccc','ccd'].map(k=>[k,{...i.parameters[k]}]))},filter:numeric(i.filter),amplifier:numeric(i.amplifier),mixer:{...i.mixer},table:i.table,modulators:i.modulators.map(m=>({destination:m.destination.value,amount:m.amount,parameters:m.parameters}))});
const bad=fn=>assert.throws(fn,api.M8ValidationError);
for(const [range,name] of [['6.5.x','EXT_PARAMS'],['6.6.x','EXT_DEFAULT']])test(`${range} External construction reproduces fixture fields with independent ownership`,()=>{
 const original=read(name,range),v=options(original),w=fixtureConstruct(api.External, v);
 for(const field of ['parameters','filter','amplifier','mixer']){assert.deepEqual(w[field],original[field]);assert.notEqual(w[field],original[field]);}
 assert.equal(w.table.instrument,w);assert.notEqual(w.table.rows[0],original.table.rows[0]);
 for(let i=0;i<4;i++){assert.equal(w.modulators[i].instrument,w);assert.notEqual(w.modulators[i].parameters,original.modulators[i].parameters);}
 v.parameters.cca.value=37;assert.notEqual(w.parameters.cca.value,37);w.parameters.cca.value=38;assert.notEqual(original.parameters.cca.value,38);
 for(const k of ['cca','ccb','ccc','ccd'])assert.notEqual(w.parameters[k],original.parameters[k]);
 fxs(w.table.rows[0])[0].value=39;assert.notEqual(fxs(original.table.rows[0])[0].value,39);
 const copy=w.clone();assert.equal(copy.table.instrument,copy);assert.equal(copy.modulators[0].instrument,copy);assert.notEqual(copy.parameters,w.parameters);
 assert.equal(w.metadata.source,undefined);assert.deepEqual(original.clone().metadata.source.bytes,original.metadata.source.bytes);
});
test('External components use External filter and destination catalogs',()=>{
 const original=read('EXT_DEFAULT'),v=options(original);
 for(let type=0;type<=7;type++)assert.equal(fixtureConstruct(api.External, {...v,filter:{...v.filter,type}}).filter.type.value,type);
 const wave=read('WAV_DEFAULT');wave.filter.type=8;
 bad(()=>fixtureConstruct(api.External, {...v,filter:wave.filter}));
 const sampler=read('SAM_DEFAULT');
 bad(()=>fixtureConstruct(api.External, {...v,modulators:[{destination:14,amount:0,parameters:sampler.modulators[0].parameters},...v.modulators.slice(1)]}));
 const w=fixtureConstruct(api.External, {...v,parameters:original.parameters,amplifier:original.amplifier,mixer:original.mixer,filter:sampler.filter,modulators:sampler.modulators});
 for(let i=0;i<4;i++){assert.equal(w.modulators[i].instrument,w);assert.deepEqual(w.modulators[i].destination,api.External.resolveDestination(sampler.modulators[i].destination.value));}
 assert.notEqual(w.filter,sampler.filter);assert.notEqual(w.parameters,original.parameters);
 const lfo=new api.LFOParameters({oscillator:0,trigger:0,frequency:12});
 const withLFO=fixtureConstruct(api.External, {...v,modulators:Array.from({length:4},()=>({destination:api.External.resolveDestination('CCA').value,amount:255,parameters:lfo}))});
 assert.ok(withLFO.modulators[0] instanceof api.LFO);assert.equal(withLFO.modulators[0].destination.label,'CCA');
 withLFO.modulators[0].parameters.frequency=13;assert.equal(lfo.frequency,12);assert.equal(withLFO.modulators[1].parameters.frequency,12);
});
test('plain External authoring rejects invalid values and storage/display wrappers',()=>{
 const v=options(read('EXT_DEFAULT'));
 for(const input of [-1,255,'0',null,api.ExternalParameters.resolveInput(0)])bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,input}}));
 for(const channel of [0,17,255,'1',null])bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,channel}}));
 for(const field of ['bank','programChange'])for(const value of [-1,128,0.5,NaN,'0'])bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,[field]:value}}));
 for(const k of ['cca','ccb','ccc','ccd'])for(const value of [-1,128,0.5,'0'])bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,[k]:{cc:1,value}}}));
 bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,cca:{cc:null,value:null}}}));
 bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,customCcs:[]}}));
 for(const [field,value] of [['name',null],['name','é'],['name','x'.repeat(99)],['transpose',1],['transpose',{kind:'unknown',value:2}],['eqIndex',128],['tableTick',256]])bad(()=>fixtureConstruct(api.External, {...v,[field]:value}));
 for(const extra of [{type:'external'},{metadata:{}},{raw:{}},{display:{}}])bad(()=>fixtureConstruct(api.External, {...v,...extra}));
 bad(()=>fixtureConstruct(api.External, {...v,filter:{...v.filter,type:8}}));bad(()=>fixtureConstruct(api.External, {...v,amplifier:{...v.amplifier,limit:9}}));
 for(const modulators of [Array(4),[],v.modulators.slice(1),[...v.modulators,v.modulators[0]],[{destination:0,amount:0,parameters:{}},...v.modulators.slice(1)]])bad(()=>fixtureConstruct(api.External, {...v,modulators}));
 bad(()=>fixtureConstruct(api.External, {...v,parameters:read('SAM_DEFAULT').parameters}));
});
test('External stored outliers survive hydration, whole copies and component copies',()=>{
 const original=read('EXT_DEFAULT'),m=require('../dist/src/models'),{unknownEnum}=require('../dist/src/values');
 const unknown=m.instrumentFromValues({...original,name:null,transpose:{kind:'unknown',value:2},eqIndex:255,parameters:{input:unknownEnum(255),port:unknownEnum(255),channel:255,bank:254,programChange:254,customCcs:Array.from({length:4},()=>({cc:254,value:254}))},filter:{...original.filter,type:unknownEnum(255)},amplifier:{...original.amplifier,limit:unknownEnum(255)}},original.metadata);
 for(const w of [unknown,unknown.clone(),fixtureConstruct(api.External, unknown)]){assert.equal(w.name,null);assert.equal(w.transpose.value,2);assert.equal(w.eqIndex,255);assert.equal(w.parameters.input.value,255);assert.equal(w.parameters.cca.cc,254);assert.equal(w.parameters.cca.value,254);assert.equal(w.filter.type.value,255);assert.equal(w.amplifier.limit.value,255);assert.equal(w.modulators[0].instrument,w);}
 const v=options(original),copy=fixtureConstruct(api.External, {...v,parameters:unknown.parameters,filter:unknown.filter,amplifier:unknown.amplifier});
 assert.equal(copy.parameters.input.value,255);assert.equal(copy.filter.type.value,255);assert.equal(copy.amplifier.limit.value,255);
 bad(()=>fixtureConstruct(api.External, {...v,parameters:{...v.parameters,input:255}}));bad(()=>fixtureConstruct(api.External, {...v,filter:numeric(unknown.filter)}));
 assert.deepEqual(unknown.clone().metadata.source.bytes,original.metadata.source.bytes);assert.equal(fixtureConstruct(api.External, unknown).metadata.source,undefined);
});
test('numeric External Song inputs copy independently and mappings use the owned instance',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_EXT_A.m8s`)),{scale,key,metadata:_sourceMetadata,...rest}=source;
 const song=fixtureConstruct(api.Song, {...rest,key:key.value,instruments:[{type:'external',...options(read('EXT_DEFAULT'))},...source.instruments.slice(1)]});
 assert.ok(song.instruments[0] instanceof api.External);assert.equal(song.instruments[0].table.instrument,song.instruments[0]);
 assert.equal(song.midiMappings[0].destination.label,'I00:CCA VAL');assert.equal(song.clone().instruments[0].modulators[0].instrument.type,'external');
});
test('External construction reads each caller parameter getter once',()=>{
 const v=options(read('EXT_DEFAULT'));let reads=0;
 const w=fixtureConstruct(api.External, {...v,parameters:{...v.parameters,get channel(){return ++reads===1?5:999;}}});assert.equal(reads,1);assert.equal(w.parameters.channel,5);
});
