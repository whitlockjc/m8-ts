'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const bytes=(prefix,range='6.5.x')=>fs.readFileSync(`${root}/fixtures/${range}/instruments/${prefix}_DEFAULT.m8i`);
const specs=[
 ['MacrosynthParameters',{shape:0,timbre:128,color:128,degrade:0,redux:0},'shape','resolveShape'],
 ['SamplerParameters',{modeAmount:128,playMode:0,slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''},'playMode','resolvePlayMode'],
 ['WavsynthParameters',{shape:0,size:32,mult:0,warp:0,scan:0},'shape','resolveShape'],
 ['AmplifierParameters',{amount:0,limit:0,pan:128},'limit','resolveLimit'],
 ['LFOParameters',{oscillator:0,trigger:0,frequency:16},'oscillator','resolveOscillator'],
 ['LFOParameters',{oscillator:0,trigger:0,frequency:16},'trigger','resolveTrigger'],
 ['TriggerEnvelopeParameters',{attack:0,hold:0,decay:0,source:255},'source','resolveSource'],
 ['TrackingParameters',{source:0,lowestValue:0,highestValue:127},'source','resolveSource'],
];
for(const [name,values,field,resolver] of specs)test(`${name}.${field}: all bytes distinguish authoring from inspection`,()=>{
 const C=api[name],p=new C(values);
 for(let value=0;value<256;value++){
  const resolved=C[resolver](value),before=p.clone();
  if(resolved===null || resolved.known){p[field]=resolved?.value ?? null;assert.deepEqual(p[field],resolved);assert.deepEqual(new C({...values,[field]:value})[field],resolved);}
  else{
   assert.throws(()=>{p[field]=resolved.value},e=>e instanceof api.M8ValidationError && diagnosticLocation(e)===`${name}.${field}` && /known code/.test(e.expected));
   assert.deepEqual(p,before);
   assert.throws(()=>new C({...values,[field]:value}),api.M8ValidationError);
  }
 }
 for(const input of [...(name==='TriggerEnvelopeParameters'?[]:[null]),undefined,true,{},'0',-1,256,0.5,NaN,Infinity])assert.throws(()=>{p[field]=input},api.M8ValidationError);
});
for(const [name,prefix,type] of [['Sampler','SAM','sampler'],['Wavsynth','WAV','wavsynth'],['Macrosynth','MAC','macrosynth'],['FMSynth','FM','fm_synth'],['Hypersynth','HYP','hypersynth'],['External','EXT','external'],['MIDIOut','MID','midi_out']])test(`${name}: contextual creation and edits reject unavailable choices`,()=>{
 const i=api.readInstrument(bytes(prefix)),m=i.modulators[0];
 for(let value=0;value<16;value++){
  const resolved=api[name].resolveDestination(value),previous=m.destination;
  if(resolved.known){m.destination=value;assert.deepEqual(m.destination,resolved);new api.AHDEnvelope({destination:value,amount:0,parameters:{attack:0,hold:0,decay:0}},i);}
  else{
   assert.throws(()=>{m.destination=value},api.M8ValidationError);assert.deepEqual(m.destination,previous);
   const old=i.modulators;
   assert.throws(()=>i.setModulator(0,value,0,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0})),api.M8ValidationError);assert.equal(i.modulators,old);
   assert.throws(()=>new api.AHDEnvelope({destination:value,amount:0,parameters:{attack:0,hold:0,decay:0}},i),api.M8ValidationError);
  }
 }
 if(i.filter)for(let value=0;value<256;value++){
  const resolved=i.filter.resolveType(value),before=i.filter.clone();
  if(resolved.known){i.filter.type=value;assert.deepEqual(i.filter.type,resolved);new api.FilterParameters({type:value,cutoff:0,resonance:0},type);}
  else{assert.throws(()=>{i.filter.type=value},api.M8ValidationError);assert.deepEqual(i.filter,before);assert.throws(()=>new api.FilterParameters({type:value,cutoff:0,resonance:0},type),api.M8ValidationError);}
 }
});
for(const range of ['6.5.x','6.6.x'])test(`${range}: unknown enums survive reading, unrelated edits and every supported copy path`,()=>{
 const raw=bytes('WAV',range);
 raw[0x20]=255;raw[0x25]=254;raw[0x29]=253;
 raw[0x4d]=0x3f;raw[0x4f]=252;raw[0x50]=251; // LFO, unknown destination and choices
 raw[0x53]=0x40;raw[0x58]=250; // Trigger Envelope source
 raw[0x59]=0x50;raw[0x5b]=249; // Tracking source
 const i=api.readInstrument(raw),record=i.metadata.source.bytes;
 const subjects=[[i.parameters,'shape',255],[i.filter,'type',254],[i.amplifier,'limit',253],
  [i.modulators[0],'destination',15],[i.modulators[0].parameters,'oscillator',252],[i.modulators[0].parameters,'trigger',251],
  [i.modulators[1].parameters,'source',250],[i.modulators[2].parameters,'source',249]];
 for(const [object,key,value] of subjects){assert.equal(object[key].value,value);assert.equal(object[key].known,false);assert.throws(()=>{object[key]=value},api.M8ValidationError);assert.equal(object.clone()[key].value,value);}
 for(const p of [i.parameters,i.amplifier,...i.modulators.map(m=>m.parameters)])assert.deepEqual(new p.constructor(p),p);
 assert.deepEqual(new api.FilterParameters(i.filter,'wavsynth'),i.filter);
 assert.throws(()=>new api.FilterParameters(i.filter,'sampler'),api.M8ValidationError);
 i.parameters.scan=5;i.filter.cutoff=6;i.amplifier.pan=7;i.modulators[0].amount=8;i.modulators[0].parameters.frequency=9;i.name='EDIT';
 for(const copy of [i.clone(),fixtureConstruct(api.Wavsynth, i)]){
  assert.equal(copy.parameters.shape.value,255);assert.equal(copy.modulators[0].parameters.trigger.value,251);
  assert.equal(copy.modulators[0].instrument,copy);copy.parameters.shape=0;assert.equal(i.parameters.shape.value,255);
 }
 assert.deepEqual(i.metadata.source.bytes,record);
 assert.throws(()=>fixtureConstruct(api.Wavsynth, {...i}),api.M8ValidationError);
 const fm=api.readInstrument(bytes('FM',range));
 assert.throws(()=>fixtureConstruct(api.FMSynth, {...fm,modulators:i.modulators}),api.M8ValidationError);
 const slots=i.modulators;assert.throws(()=>i.setModulator(3,0,0,i.modulators[0].parameters),api.M8ValidationError);assert.equal(i.modulators,slots);
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);raw.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes);assert.equal(song.instruments[0].parameters.shape.value,255);
 const songCopy=fixtureConstruct(api.Song, song);assert.equal(songCopy.instruments[0].modulators[0].parameters.oscillator.value,252);
 const withRawBank={...song,instruments:[...song.instruments]};withRawBank.instruments[0]={...song.instruments[0]};
 assert.throws(()=>fixtureConstruct(api.Song, withRawBank),api.M8ValidationError);
 const samBytes=bytes('SAM',range);samBytes[0x20]=255;const sam=api.readInstrument(samBytes);
 assert.equal(sam.parameters.playMode.value,255);assert.equal(sam.parameters.modeAmountLabel,null);
 assert.equal(new api.SamplerParameters(sam.parameters).playMode.value,255);sam.parameters.modeAmount=9;assert.equal(sam.clone().parameters.playMode.value,255);
});
test('constructor callbacks cannot authorize unknown authoring',()=>{
 const input={shape:0,size:0,mult:0,warp:0,scan:0};
 Object.defineProperty(input,'size',{enumerable:true,get(){
  assert.throws(()=>new api.WavsynthParameters({shape:255,size:0,mult:0,warp:0,scan:0}),api.M8ValidationError);
  return 0;
 }});
 assert.equal(new api.WavsynthParameters(input).size,0);
});
