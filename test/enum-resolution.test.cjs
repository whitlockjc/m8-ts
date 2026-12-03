'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const api=require('../dist/src');
const {catalogs}=require('../dist/generated/catalogs');
const {root}=require('../scripts/source.cjs');
const {resolveEnum}=require('../dist/src/enum-resolution');
const fixed=[['MacrosynthParameters','Shape','macrosynth_6_0_1_shape'],['LFOParameters','Oscillator','modulation_6_0_1_lfo_oscillator'],['LFOParameters','Trigger','modulation_6_0_1_lfo_trigger'],['TriggerEnvelopeParameters','Source','modulation_6_0_1_trigger_source'],['TrackingParameters','Source','modulation_6_0_1_tracking_source'],['AmplifierParameters','Limit','parameters_6_0_1_limit_type'],['SamplerParameters','PlayMode','sampler_6_0_1_play_mode'],['WavsynthParameters','Shape','wavsynth_6_0_1_shape']];
function check(resolve,catalog,max=255,nullable=false){
 for(let value=0;value<=max;value++){
  const result=resolve(value),entry=catalog[value];
  if(nullable && entry?.id==='unset'){assert.equal(result,null);assert.equal(resolve(null),null);assert.equal(resolve(entry.id),null);assert.equal(resolve(entry.label),null);continue;}
  assert.equal(result.value,value);assert.equal(result.known,!!entry);assert.ok(Object.isFrozen(result));
  if(entry){assert.equal(result.id,entry.id);assert.equal(result.label,entry.label);
   for(const name of [entry.id,entry.label]){
    const matches=Object.values(catalog).filter(e=>e.id===name||e.label===name);
    if(matches.length===1)assert.deepEqual(resolve(name),result);else assert.throws(()=>resolve(name),api.M8ValidationError);
   }
  }else{assert.equal(result.id,undefined);assert.equal(result.label,undefined);}
 }
 for(const input of [-1,max+1,1.5,NaN,Infinity,...(nullable?[]:[null]),undefined,true,{},'', ' not-a-name '])assert.throws(()=>resolve(input),api.M8ValidationError);
}
for(const [cls,field,catalog] of fixed)test(`${cls}.resolve${field} matches its fixed catalog`,()=>check(api[cls]['resolve'+field],catalogs[catalog],255,cls==='TriggerEnvelopeParameters'));
const instruments=[['Sampler','SAM','sampler'],['Wavsynth','WAV','wavsynth'],['Macrosynth','MAC','macrosynth'],['FMSynth','FM','fm_synth'],['Hypersynth','HYP','hypersynth'],['External','EXT','external'],['MIDIOut','MID','midi_out']];
const load=prefix=>api.readInstrument(fs.readFileSync(path.join(root,`fixtures/6.5.x/instruments/${prefix}_DEFAULT.m8i`)));
for(const [cls,prefix,type] of instruments)test(`${cls} destination resolvers use the actual catalog and owner`,()=>{
 const catalog=catalogs[type+'_6_0_1_destination'],owner=load(prefix),mod=owner.modulators[0];
 check(api[cls].resolveDestination,catalog,15);check(input=>mod.resolveDestination(input),catalog,15);
 const previous=mod.destination.value;
 const target=mod.resolveDestination(5);assert.equal(mod.destination.value,previous);
 mod.destination=target.value;assert.deepEqual(mod.destination,target);
 const clone=owner.clone();assert.equal(clone.modulators[0].instrument,clone);
 assert.deepEqual(clone.modulators[0].resolveDestination(5),target);
});
test('filter resolvers respect type-specific catalogs and clone context',()=>{
 for(const [,prefix,type] of instruments.filter(x=>x[2]!=='midi_out')){
  const owner=load(prefix),filter=owner.filter;
  const catalog=Object.fromEntries(Object.entries(catalogs.parameters_6_0_1_filter_type).filter(([n])=>type==='wavsynth'||Number(n)<=7));
  check(input=>api.FilterParameters.resolveType(input,type),catalog);
  check(input=>filter.resolveType(input),catalog);
  const before=filter.type;assert.deepEqual(filter.clone().resolveType(8),filter.resolveType(8));assert.deepEqual(filter.type,before);
  filter.type=filter.resolveType('LOWPASS').value;assert.equal(filter.type.label,'LOWPASS');
 }
 for(const context of [undefined,null,'none','midi_out',{},1])assert.throws(()=>api.FilterParameters.resolveType(0,context),api.M8ValidationError);
 assert.throws(()=>load('SAM').filter.resolveType('WAV LP'),api.M8ValidationError);
});
test('shared lookup rejects ambiguity, accepts exact IDs, and never coerces numeric strings',()=>{
 const c={0:{id:'first',label:'DUP'},1:{id:'second',label:'DUP'}};
 assert.throws(()=>resolveEnum(c,'DUP','test'),e=>e instanceof api.M8ValidationError&&/unambiguous/.test(e.expected));
 assert.equal(resolveEnum(c,'second','test').value,1);
 assert.throws(()=>resolveEnum(c,'1','test'),api.M8ValidationError);
 assert.throws(()=>api.SamplerParameters.resolvePlayMode('RePitch'),api.M8ValidationError);
});
test('resolve then assign preserves getter shape and non-mutation',()=>{
 const owner=load('SAM'),p=owner.parameters;
 const before=p.clone(),choice=api.SamplerParameters.resolvePlayMode('REPITCH');assert.deepEqual(p,before);
 p.playMode=choice.value;assert.deepEqual(p.playMode,choice);
 owner.amplifier.limit=api.AmplifierParameters.resolveLimit('CLIP').value;assert.equal(owner.amplifier.limit.label,'CLIP');
});
test('FX numeric lookup preserves every byte with and without owner context',()=>{
 const owner=load('SAM');
 for(let value=0;value<256;value++)for(const context of [undefined,owner]){
  const result=api.FX.resolveCommand(value,context);if(value===255){assert.equal(result,null);continue;}assert.equal(result.value,value);assert.ok(Object.isFrozen(result));
  assert.equal(new api.FX({command:value,value:0}).commandDisplay(context),result.known?result.label:'---');
 }
 for(const value of [-1,256,NaN,1.5])assert.throws(()=>api.FX.resolveCommand(value),api.M8ValidationError);
 assert.throws(()=>api.FX.resolveCommand(0,null),api.M8ValidationError);
});
