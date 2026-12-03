'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fxs} = require('./named-fx-helpers.cjs');
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const variants={Sampler:'SAM',Wavsynth:'WAV',Macrosynth:'MAC',FMSynth:'FM',Hypersynth:'HYP',External:'EXT',MIDIOut:'MID'};
const load=(prefix,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${prefix}_DEFAULT.m8i`));
for(const range of ['6.5.x','6.6.x'])for(const [name,prefix] of Object.entries(variants))test(`${range} ${name} supports common edits and independent clones`,()=>{
 const i=load(prefix,range),before=i.metadata.source.bytes;
 i.name='EDIT';i.transpose=false;i.tableTick=255;i.eqIndex=127;
 assert.equal(i.name,'EDIT');assert.equal(i.transpose,false);assert.equal(i.tableTick,255);assert.equal(i.eqIndex,127);
 i.eqIndex=null;assert.equal(i.eqIndex,null);
 const copy=i.clone();assert.ok(copy instanceof api[name]);assert.deepEqual(copy,i);assert.notEqual(copy,i);
 copy.name='COPY';assert.equal(i.name,'EDIT');
 i.name='ORIGINAL';assert.equal(copy.name,'COPY');i.name='EDIT';
 assert.equal('settings' in i,false);
 for(const key of ['parameters','modulators','table'])assert.notEqual(copy[key],i[key]);
 for(let n=0;n<4;n++)assert.notEqual(copy.modulators[n],i.modulators[n]);
 assert.notEqual(copy.table.rows[0],i.table.rows[0]);assert.notEqual(fxs(copy.table.rows[0])[0],fxs(i.table.rows[0])[0]);
 if(name!=='MIDIOut'){
  for(const [key,cls] of [['filter','FilterParameters'],['amplifier','AmplifierParameters'],['mixer','MixerParameters']]){
   assert.ok(i[key] instanceof api[cls]);assert.notEqual(copy[key],i[key]);
   i[key]=copy[key];assert.notEqual(i[key],copy[key]);
  }
  copy.filter.cutoff=0;copy.amplifier.pan=9;copy.mixer.dry=1;
  assert.notEqual(i.amplifier.pan,9);assert.notEqual(i.mixer.dry,1);
 } else for(const key of ['filter','amplifier','mixer'])assert.equal(i[key],null);
 assert.deepEqual(i.metadata.source.bytes,before);assert.deepEqual(copy.metadata.source.bytes,before);
 assert.throws(()=>{i.type='none'},TypeError);assert.throws(()=>i.modulators.pop(),TypeError);
});
test('shared scalar setters reject invalid JavaScript inputs atomically',()=>{
 const i=load('SAM');const cases={name:[null,undefined,1,'x'.repeat(13),'a\0b','é'],transpose:[null,undefined,0,1,'true',{kind:'unknown',value:2}],tableTick:[null,undefined,-1,256,0.5,NaN,Infinity,'12',true],eqIndex:[undefined,-1,128,255,0.5,NaN,Infinity,'1',true,{kind:'unknown',value:129}]};
 for(const [key,values] of Object.entries(cases))for(const value of values){const before=JSON.stringify(i);assert.throws(()=>{i[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).includes(key));assert.equal(JSON.stringify(i),before);}
});
test('numeric enum setters enforce owner-specific options',()=>{
 const sam=load('SAM'),wav=load('WAV');assert.throws(()=>{sam.filter.type=8},api.M8ValidationError);wav.filter.type=8;
 assert.equal(sam.filter.type.value,0);assert.equal(wav.filter.type.known,true);
 sam.filter.type=1;assert.equal(sam.filter.type.id,'lowpass');assert.equal(sam.filter.type.value,1);
 assert.throws(()=>{sam.filter.type.label='wrong'},TypeError);
 sam.amplifier.limit=8;assert.equal(sam.amplifier.limit.known,true);
 assert.throws(()=>{sam.amplifier.limit=255},api.M8ValidationError);assert.equal(sam.amplifier.limit.value,8);
 const copy=sam.clone();assert.deepEqual(copy.amplifier.limit,sam.amplifier.limit);
 const independent=wav.filter.clone();independent.type=8;assert.equal(independent.type.known,true);
});
test('shared component constructors and setters enforce schema byte limits',()=>{
 const cases=[['FilterParameters',{type:0,cutoff:128,resonance:0},'sampler'],['AmplifierParameters',{amount:0,limit:0,pan:128}],['MixerParameters',{dry:255,modFx:0,delay:0,reverb:0}]];
 for(const [name,values,owner] of cases){const c=new api[name](values,owner);for(const key of Object.keys(values))for(const bad of [-1,256,0.5,NaN,Infinity,undefined,null,'1',true,{},1n,Symbol('bad')]){
  const before=JSON.stringify(c);assert.throws(()=>{c[key]=bad},api.M8ValidationError);assert.equal(JSON.stringify(c),before);
  if(bad!==undefined)assert.throws(()=>new api[name]({...values,[key]:bad},owner),api.M8ValidationError);
 }assert.throws(()=>new api[name]({...values,extra:0},owner),api.M8ValidationError);}
 assert.throws(()=>new api.FilterParameters({type:0,cutoff:0,resonance:0},'midi_out'),api.M8ValidationError);
});
test('loaded unknown common values survive cloning; NONE stays noneditable',()=>{
 const i=load('SAM');const v={...i,name:null,transpose:{kind:'unknown',value:2},eqIndex:129};
 const unknown=require('../dist/src/models').instrumentFromValues(v,i.metadata),clone=unknown.clone();assert.deepEqual(clone,unknown);
 clone.transpose=true;clone.name='KNOWN';clone.eqIndex=null;assert.equal(unknown.name,null);assert.equal(unknown.eqIndex,129);
 const none=load('NONE');const copy=none.clone();assert.ok(copy instanceof api.None);assert.deepEqual(copy,none);
 assert.throws(()=>{none.name='BAD'},TypeError);for(const key of ['filter','amplifier','mixer','transpose','tableTick','eqIndex'])assert.equal(none[key],null);
});
test('shared Instrument properties expose null safely on unsupported variants',()=>{
 const none=load('NONE'),midi=load('MID'),sampler=load('SAM');
 const unsupported=['transpose','tableTick','eqIndex','table','modulators','filter','amplifier','mixer'];
 for(const key of unsupported){
  assert.equal(none[key],null);
  assert.throws(()=>{none[key]=sampler[key]},TypeError);
  assert.throws(()=>Object.defineProperty(none,key,{value:sampler[key]}),TypeError);
  assert.equal(none[key],null);
 }
 for(const key of ['name','transpose','tableTick','eqIndex']){
  const setter=Object.getOwnPropertyDescriptor(api.Instrument.prototype,key).set;
  assert.throws(()=>setter.call(none,key==='name'?'BAD':1),api.M8ValidationError);
 }
 for(const key of ['filter','amplifier','mixer']){
  assert.equal(midi[key],null);assert.throws(()=>{midi[key]=sampler[key]},TypeError);
  assert.throws(()=>fixtureConstruct(api.MIDIOut, {...midi,[key]:sampler[key]}),api.M8ValidationError);
 }
 for(const instrument of [none,midi]){
  const copied=instrument.clone();assert.deepEqual(copied,instrument);
  assert.deepEqual(copied.metadata.source.bytes,instrument.metadata.source.bytes);
  const rebuilt=new instrument.constructor(instrument);assert.equal(rebuilt.filter,null);
 }
 midi.name='MIDI';midi.transpose=false;midi.tableTick=16;
 assert.equal(midi.name,'MIDI');assert.equal(midi.transpose,false);assert.equal(midi.tableTick,16);
 assert.ok(midi.table instanceof api.Table);assert.equal(midi.modulators.length,4);
 assert.throws(()=>fixtureConstruct(api.None, {...none,table:sampler.table}),api.M8ValidationError);
 // Generic access remains usable after checking support.
 for(const i of [none,midi,sampler])if(i.filter)i.filter.cutoff=64;
 assert.equal(sampler.filter.cutoff,64);
});

test('complete constructor values need no redundant instrument discriminator',()=>{
 for(const prefix of ['NONE','SAM','WAV','MAC','FM','HYP','EXT','MID']){
  const original=load(prefix);
  const {type,metadata,...values}=original;
  // Null properties are an output contract; complete storage-value inputs omit them.
  if(type==='none')for(const key of ['transpose','tableTick','eqIndex','table','modulators','filter','amplifier','mixer'])delete values[key];
  if(type==='midi_out')for(const key of ['filter','amplifier','mixer'])delete values[key];
  const made=new original.constructor(values,{schemaVersion:original.schema.version});
  assert.equal(made.type,type);
  assert.equal(made.filter===null, type==='none'||type==='midi_out');
  if(type!=='none')assert.equal(made.modulators[0].instrument,made);
  if(type==='sampler')assert.ok(made.parameters instanceof api.SamplerParameters);
 }
});

for (const [name,prefix] of Object.entries(variants)) test(`${name} EQ references separate authoring from lossless copying`,()=>{
 const original=load(prefix);
 for (const code of [0,127,null,129,254,255]) {
  const loaded=require('../dist/src/models').instrumentFromValues({...original,eqIndex:code},original.metadata);
  assert.equal(loaded.eqIndex,code);
  assert.equal(loaded.clone().eqIndex,code);
  assert.equal(new api[name](loaded).eqIndex,code);
  loaded.name='KEPT'; assert.equal(loaded.eqIndex,code);
  if(code>127) {
   assert.throws(()=>new api[name]({...loaded}),api.M8ValidationError);
   assert.throws(()=>{loaded.eqIndex=code},api.M8ValidationError);
   assert.equal(loaded.eqIndex,code);
  }
  loaded.eqIndex=127; assert.equal(loaded.eqIndex,127);
  loaded.eqIndex=null; assert.equal(loaded.eqIndex,null);
 }
});
test('unknown numeric EQ references survive Song copies and standalone reads',()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_DEFAULT.m8i`);
 bytes[0x4c]=255;
 const loaded=api.readInstrument(bytes);
 assert.equal(loaded.eqIndex,255);
 assert.equal(fixtureConstruct(api.Hypersynth, loaded).eqIndex,255);
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`));
 const instruments=[...song.instruments];instruments[0]=loaded;
 const {scale,key,metadata:_sourceMetadata,...values}=song;
 const parent=fixtureConstruct(api.Song, {...values,key:key.value,instruments});
 assert.equal(parent.instruments[0].eqIndex,255);
 assert.equal(parent.clone().instruments[0].eqIndex,255);
 assert.equal(fixtureConstruct(api.Song, parent).instruments[0].eqIndex,255);
 assert.deepEqual(parent.instruments[0].metadata.source.bytes,loaded.metadata.source.bytes);
});
