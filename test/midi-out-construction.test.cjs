'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
const numeric=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,typeof v==='object'&&v!==null&&'value' in v?v.value:v]));
const options=i=>({name:i.name,transpose:i.transpose,tableTick:i.tableTick,eqIndex:i.eqIndex,parameters:{port:i.parameters.port.value,channel:i.parameters.channel,bank:i.parameters.bank,programChange:i.parameters.programChange,...Object.fromEntries(['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'].map(k=>[k,{...i.parameters[k]}]))},table:i.table,modulators:i.modulators.map(m=>({destination:m.destination.value,amount:m.amount,parameters:m.parameters}))});
const bad=fn=>assert.throws(fn,api.M8ValidationError);
for(const [range,name] of [['6.5.x','MID_PARAMS'],['6.6.x','MID_DEFAULT']])test(`${range} MIDIOut construction reproduces fixture fields with independent ownership`,()=>{
 const original=read(name,range),v=options(original),w=fixtureConstruct(api.MIDIOut, v);
 for(const field of ['parameters']){assert.deepEqual(w[field],original[field]);assert.notEqual(w[field],original[field]);}
 assert.equal(w.table.instrument,w);assert.notEqual(w.table.rows[0],original.table.rows[0]);
 for(let i=0;i<4;i++){assert.equal(w.modulators[i].instrument,w);assert.notEqual(w.modulators[i].parameters,original.modulators[i].parameters);}
 v.parameters.cca.value=37;assert.notEqual(w.parameters.cca.value,37);w.parameters.cca.value=38;assert.notEqual(original.parameters.cca.value,38);
 for(const k of ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'])assert.notEqual(w.parameters[k],original.parameters[k]);
 fxs(w.table.rows[0])[0].value=39;assert.notEqual(fxs(original.table.rows[0])[0].value,39);
 const copy=w.clone();assert.equal(copy.table.instrument,copy);assert.equal(copy.modulators[0].instrument,copy);assert.notEqual(copy.parameters,w.parameters);
 assert.equal(w.metadata.source,undefined);assert.deepEqual(original.clone().metadata.source.bytes,original.metadata.source.bytes);
});
test('MIDIOut owns non-audio components and all ten nullable custom CCs',()=>{
 const original=read('MID_DEFAULT'),v=options(original);
 for(const port of [0,1,2,3])assert.equal(fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,port}}).parameters.port.value,port);
 const w=fixtureConstruct(api.MIDIOut, {...v,parameters:original.parameters,modulators:original.modulators});
 for(const field of ['filter','amplifier','mixer']){assert.equal(w[field],null);bad(()=>fixtureConstruct(api.MIDIOut, {...v,[field]:null}));assert.throws(()=>{w[field]={};},TypeError);}
 for(const key of ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj']){
  assert.notEqual(w.parameters[key],original.parameters[key]);
  w.parameters[key].cc=null;w.parameters[key].value=null;
  const n=fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,[key]:{cc:null,value:null}}});assert.equal(n.parameters[key].cc,null);
 }
 assert.equal(w.modulators[0].instrument,w);
 const sampler=read('SAM_DEFAULT');const owned=fixtureConstruct(api.MIDIOut, {...v,modulators:sampler.modulators});
 assert.equal(owned.modulators[0].instrument,owned);assert.deepEqual(owned.modulators[0].destination,api.MIDIOut.resolveDestination(sampler.modulators[0].destination.value));
});
test('plain MIDIOut authoring rejects invalid values and storage/display wrappers',()=>{
 const v=options(read('MID_DEFAULT'));
 for(const port of [-1,4,255,'0',null,api.MIDIOutParameters.resolvePort(0)])bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,port}}));
 for(const channel of [0,17,255,'1',null])bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,channel}}));
 for(const field of ['bank','programChange'])for(const value of [-1,128,0.5,NaN,'0'])bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,[field]:value}}));
 for(const k of ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'])for(const value of [-1,128,0.5,'0'])bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,[k]:{cc:1,value}}}));
 bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,ccj:{cc:128,value:null}}}));
 const {ccj,...missing}=v.parameters;assert.equal(fixtureConstruct(api.MIDIOut, {...v,parameters:missing}).parameters.ccj.cc,null);
 bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,customCcs:[]}}));
 for(const [field,value] of [['name',null],['name','é'],['name','x'.repeat(99)],['transpose',1],['transpose',{kind:'unknown',value:2}],['eqIndex',128],['tableTick',256]])bad(()=>fixtureConstruct(api.MIDIOut, {...v,[field]:value}));
 for(const extra of [{type:'midi_out'},{metadata:{}},{raw:{}},{display:{}}])bad(()=>fixtureConstruct(api.MIDIOut, {...v,...extra}));
 for(const modulators of [Array(4),[],v.modulators.slice(1),[...v.modulators,v.modulators[0]],[{destination:0,amount:0,parameters:{}},...v.modulators.slice(1)]])bad(()=>fixtureConstruct(api.MIDIOut, {...v,modulators}));
 bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:read('SAM_DEFAULT').parameters}));
});
test('MIDIOut stored outliers survive hydration, whole copies and component copies',()=>{
 const original=read('MID_DEFAULT'),m=require('../dist/src/models'),{unknownEnum}=require('../dist/src/values');
 const unknown=m.instrumentFromValues({...original,name:null,transpose:{kind:'unknown',value:2},eqIndex:255,parameters:{port:unknownEnum(255),channel:255,bank:254,programChange:254,customCcs:Array.from({length:10},()=>({cc:254,value:254}))}},original.metadata);
 for(const w of [unknown,unknown.clone(),fixtureConstruct(api.MIDIOut, unknown)]){assert.equal(w.name,null);assert.equal(w.transpose.value,2);assert.equal(w.eqIndex,255);assert.equal(w.parameters.port.value,255);assert.equal(w.parameters.cca.cc,254);assert.equal(w.parameters.cca.value,254);assert.equal(w.modulators[0].instrument,w);}
 const v=options(original),copy=fixtureConstruct(api.MIDIOut, {...v,parameters:unknown.parameters});
 assert.equal(copy.parameters.port.value,255);
 bad(()=>fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,port:255}}));
 assert.deepEqual(unknown.clone().metadata.source.bytes,original.metadata.source.bytes);assert.equal(fixtureConstruct(api.MIDIOut, unknown).metadata.source,undefined);
});
test('numeric MIDIOut Song inputs copy independently and mappings use the owned instance',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_MID_A.m8s`)),{scale,key,metadata:_sourceMetadata,...rest}=source;
 const song=fixtureConstruct(api.Song, {...rest,key:key.value,instruments:[{type:'midi_out',...options(read('MID_DEFAULT'))},...source.instruments.slice(1)]});
 assert.ok(song.instruments[0] instanceof api.MIDIOut);assert.equal(song.instruments[0].table.instrument,song.instruments[0]);
 assert.equal(song.midiMappings[0].destination.label,'I00:CCA VAL');assert.equal(song.clone().instruments[0].modulators[0].instrument.type,'midi_out');
});
test('MIDIOut construction reads each caller parameter getter once',()=>{
 const v=options(read('MID_DEFAULT'));let reads=0;
 const w=fixtureConstruct(api.MIDIOut, {...v,parameters:{...v.parameters,get channel(){return ++reads===1?5:999;}}});assert.equal(reads,1);assert.equal(w.parameters.channel,5);
});
