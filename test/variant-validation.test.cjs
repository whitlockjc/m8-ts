'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),yaml=require('yaml'),{root}=require('../scripts/source.cjs');
const text=(d,f)=>f==='json'?JSON.stringify(d):yaml.stringify(d);
function rejects(d,kind,format,path,keyword){
 for(const reader of ['read'+kind,'readM8'])assert.throws(()=>a[reader](text(d,format),{format}),e=>{
  assert.ok(e instanceof a.M8ValidationError);assert.equal(e.context,reader);assert.deepEqual(e.path,path);
  if(keyword){assert.equal(e.cause.keyword,keyword);assert.ok(e.cause.schemaPath);assert.ok(e.cause.instancePath!==undefined);}
  return true;
 });
}
for(const version of ['6.0.1','6.0.2'])for(const C of [a.None,a.Wavsynth,a.Macrosynth,a.Sampler,a.MIDIOut,a.FMSynth,a.Hypersynth,a.External])
 test(`${C.name} ${version} recognized variant reports its name field in both formats`,()=>{
  const instrument=new C({}, {schemaVersion:version});
  const before=Buffer.from(a.writeInstrument(instrument));
  const doc=JSON.parse(a.writeInstrument(instrument,{format:'json',preserveBytes:false}));doc.data.name=null;
  for(const format of ['json','yaml'])rejects(doc,'Instrument',format,['data','name'],'type');
  assert.deepEqual(Buffer.from(a.writeInstrument(instrument)),before);
 });
for(const version of ['6.0.1','6.0.2'])for(const [C,key] of [[a.AHDEnvelopeParameters,'attack'],[a.ADSREnvelopeParameters,'sustain'],[a.DrumEnvelopeParameters,'peak'],[a.LFOParameters,'frequency'],[a.TriggerEnvelopeParameters,'hold'],[a.TrackingParameters,'highestValue']])
 test(`${C.name} ${version} nested failures retain owner and parameter paths`,()=>{
  const instrument=new a.Sampler({}, {schemaVersion:version});instrument.setModulator(2,0,128,new C());
  const doc=JSON.parse(a.writeInstrument(instrument,{format:'json',preserveBytes:false}));
  const before=Buffer.from(a.writeInstrument(instrument));doc.data.modulators[2].parameters[key]='invalid';
  for(const format of ['json','yaml'])rejects(doc,'Instrument',format,['data','modulators',2,'parameters',key],'type');
  assert.deepEqual(Buffer.from(a.writeInstrument(instrument)),before);
 });
for(const format of ['json','yaml'])test(`${format} matching variants report missing/extra fields and reject unknown types`,()=>{
 const fresh=()=>JSON.parse(a.writeInstrument(new a.Sampler({}, {schemaVersion:'6.0.2'}),{format:'json',preserveBytes:false}));
 let d=fresh();delete d.data.parameters.samplePath;rejects(d,'Instrument',format,['data','parameters','samplePath'],'required');
 d=fresh();d.data.parameters.extra=1;rejects(d,'Instrument',format,['data','parameters','extra'],'additionalProperties');
 d=fresh();d.data.type=254;rejects(d,'Instrument',format,['data','type']);
 d=fresh();delete d.data.type;rejects(d,'Instrument',format,['data','type']);
 d=fresh();d.data.modulators[1].type=99;rejects(d,'Instrument',format,['data','modulators',1,'type']);
 d=fresh();d.data.type='Sampler';d.data.parameters.samplePath=null;rejects(d,'Instrument',format,['data','parameters','samplePath'],'type');
});
for(const [fw,file] of [['6.5.x','INSTRUMENTS'],['6.6.x','MIDI_SAM_C']])
 test(`${fw} Song fixture variant diagnostics preserve lossless snapshots and atomic rejection`,()=>{
  const bytes=fs.readFileSync(`${root}/fixtures/${fw}/songs/${file}.m8s`),song=a.readSong(bytes);
  const doc=JSON.parse(a.writeSong(song,{format:'json'}));
  const index=doc.data.instruments.findIndex(i=>i.type.value===(fw==='6.5.x'?0:2));assert.ok(index>=0);
  const parameter=fw==='6.5.x'?'size':'samplePath';
  // Make every other name authoring-valid, isolating the recognized active Instrument's name.
  const semantic=structuredClone(doc);delete semantic.preservation;
  for(const i of semantic.data.instruments)if(i.name===null)i.name='';
  semantic.data.instruments[index].name=null;
  for(const format of ['json','yaml']){
   rejects(semantic,'Song',format,['data','instruments',index,'name'],'type');
   const invalid=structuredClone(doc);invalid.data.instruments[index].parameters[parameter]=fw==='6.5.x'?'invalid':42;
   rejects(invalid,'Song',format,['data','instruments',index,'parameters',parameter],'type');
   const restored=a.readSong(text(doc,format),{format});assert.deepEqual(Buffer.from(a.writeSong(restored)),bytes);
  }
  assert.deepEqual(Buffer.from(a.writeSong(song)),bytes);
  if(fw==='6.6.x')assert.throws(()=>a.writeSong(song,{format:'json',preserveBytes:false}),e=>{
   assert.ok(e instanceof a.M8ValidationError);assert.deepEqual(e.path,['data','instruments',0,'name']);
   assert.ok(e.cause instanceof a.M8ValidationError);assert.equal(e.cause.cause.keyword,'type');return true;
  });
 });
for(const format of ['json','yaml'])test(`${format} other constant-discriminator objects report the selected branch`,()=>{
 const song=new a.Song({}, {schemaVersion:'6.6.2'});
 const doc=JSON.parse(a.writeSong(song,{format:'json',preserveBytes:false}));
 doc.data.liveQuantize={mode:'steps',steps:0};
 rejects(doc,'Song',format,['data','liveQuantize','steps'],'minimum');
 doc.data.liveQuantize={mode:'chain_length',steps:4};
 rejects(doc,'Song',format,['data','liveQuantize','steps'],'additionalProperties');
});
