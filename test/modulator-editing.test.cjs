'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {catalogs}=require('../dist/src/values');
const variants=[['AHDEnvelope','ahd_env',{attack:0,hold:0,decay:128}],['ADSREnvelope','adsr_env',{attack:0,decay:0,sustain:255,release:0}],['DrumEnvelope','drum_env',{peak:0,body:0,decay:0}],['LFO','lfo',{oscillator:0,trigger:0,frequency:16}],['TriggerEnvelope','trig_env',{attack:0,hold:0,decay:0,source:255}],['Tracking','tracking',{source:0,lowestValue:0,highestValue:127}]];
const owners={WAV:'wavsynth',MAC:'macrosynth',SAM:'sampler',FM:'fm_synth',HYP:'hypersynth',EXT:'external',MID:'midi_out'};
const owner = prefix => api.readInstrument(fs.readFileSync(path.join(root, `fixtures/6.5.x/instruments/${prefix}_DEFAULT.m8i`)));
const plain=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,v!==null && typeof v==='object'?v.value:v]));
for(const [name,type,parameters] of variants)test(`${name} constructor, setters and parameter validation`,()=>{
 const input={destination:0,amount:128,parameters:{...parameters}};
 const m=new api[name](input,owner('SAM'));input.amount=0;input.parameters[Object.keys(parameters)[0]]=99;
 assert.equal(m.amount,128);assert.equal(m.type,type);assert.ok(m.parameters instanceof api[name+'Parameters']);
 for(const [key,max] of [['amount',255],['destination',15]]){
  for(const value of [-1,max+1,1.5,NaN,Infinity,'1',null,undefined,{}]){
   const before=m.clone();assert.throws(()=>{m[key]=value},api.M8ValidationError);assert.deepEqual(m,before);
   if(value!==undefined)assert.throws(()=>new api[name]({...input,[key]:value},owner('SAM')),api.M8ValidationError);
  }
  for(const value of [0,key==='destination'?Math.max(...Object.keys(catalogs.sampler_6_0_1_destination).map(Number)):max]){m[key]=value;assert.equal(key==='destination'?m[key].value:m[key],value);}
 }
 for(const key of Object.keys(parameters)){
  for(const value of [-1,256,0.5,NaN,Infinity,'1',...(type==='trig_env'&&key==='source'?[]:[null]),undefined,{}]){
   const before=plain(m.parameters);assert.throws(()=>{m.parameters[key]=value},api.M8ValidationError);assert.deepEqual(plain(m.parameters),before);
   if(value!==undefined)assert.throws(()=>new api[name+'Parameters']({...parameters,[key]:value}),api.M8ValidationError);
  }
  for(const value of [0,name==='Tracking'&&key!=='source'?127:255]){const resolve=api[name+'Parameters']['resolve'+key[0].toUpperCase()+key.slice(1)];if(resolve&&resolve(value)!==null&&!resolve(value).known){assert.throws(()=>{m.parameters[key]=value},api.M8ValidationError);continue;}m.parameters[key]=value;assert.equal(plain(m.parameters)[key],type==='trig_env'&&key==='source'&&value===255?null:value);}
 }
 const editKey=Object.keys(parameters).find(key=>!api[name+'Parameters']['resolve'+key[0].toUpperCase()+key.slice(1)]);
 const clone=m.clone();assert.ok(clone instanceof api[name]);assert.deepEqual(clone,m);assert.notEqual(clone.parameters,m.parameters);
 clone.amount=3;clone.destination=1;clone.parameters[editKey]=12;
 assert.equal(m.amount,255);assert.equal(m.destination.value,Math.max(...Object.keys(catalogs.sampler_6_0_1_destination).map(Number)));assert.equal(plain(m.parameters)[editKey],name==='Tracking'?127:255);
 m.parameters[editKey]=11;assert.equal(plain(clone.parameters)[editKey],12);
 const pc=m.parameters.clone();pc[editKey]=10;assert.equal(plain(m.parameters)[editKey],11);
 assert.throws(()=>{m.type='lfo'},TypeError);m.parameters=pc;assert.notEqual(m.parameters,pc);assert.deepEqual(m.parameters,pc);assert.equal('settings' in m,false);
 assert.throws(()=>new api[name](input,'none'),api.M8ValidationError);
 assert.throws(()=>new api[name](input),api.M8ValidationError);
 assert.throws(()=>new api[name]({...input,parameters:{wrong:0}},owner('SAM')),api.M8ValidationError);
});
for(const [prefix,owner] of Object.entries(owners))test(`${owner} destinations and fixture-owned clones`,()=>{
 const seen=new Set();
 for(const suffix of ['A','B']){
  const i=api.readInstrument(fs.readFileSync(path.join(root,`fixtures/6.5.x/instruments/${prefix}_MODS_${suffix}.m8i`)));
  const original=i.metadata.source.bytes;
  for(const m of i.modulators){
   assert.equal(m.instrument,i);seen.add(m.type);
   for(let value=0;value<16;value++){
    const entry=catalogs[owner+'_6_0_1_destination'][value];
    if(!entry){assert.throws(()=>{m.destination=value},api.M8ValidationError);continue;}
    m.destination=value;
    assert.equal(m.destination.value,value);assert.equal(m.destination.label,entry?.label);assert.equal(m.destination.known,!!entry);
    assert.ok(Object.isFrozen(m.destination));
   }
   m.amount=17;
  }
  i.name='EDIT';
  const clone=i.clone();assert.equal(clone.modulators[0].instrument,clone);clone.modulators[0].destination=1;clone.modulators[0].amount=9;
  assert.equal(i.modulators[0].destination.value,Math.max(...Object.keys(catalogs[owner+'_6_0_1_destination']).map(Number)));assert.equal(i.modulators[0].amount,17);
  assert.equal(clone.modulators[0].destination.label,catalogs[owner+'_6_0_1_destination'][1].label);
  assert.deepEqual(i.metadata.source.bytes,original);assert.deepEqual(clone.metadata.source.bytes,original);
  assert.throws(()=>i.modulators.pop(),TypeError);assert.throws(()=>{i.modulators[0]=clone.modulators[0]},TypeError);
 }
 assert.equal(seen.size,6);
});
test('unknown parameter enum codes and trigger references remain lossless',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.5.x/instruments/WAV_DEFAULT.m8i'));
 bytes[0x4d]=0x30;bytes[0x4f]=255;bytes[0x50]=254;
 const lfo=api.readInstrument(bytes).modulators[0];
 assert.equal(lfo.parameters.oscillator.known,false);assert.equal(lfo.clone().parameters.trigger.value,254);
 const trigger=new api.TriggerEnvelope({destination:0,amount:0,parameters:{attack:0,hold:0,decay:0,source:0}},owner('SAM'));
 for(const [value,label] of [[0,'00'],[128,'TRACK 1'],[135,'TRACK 8'],[255,'--']]){trigger.parameters.source=value;assert.equal(trigger.parameters.source?.value ?? null,value===255?null:value);if(value!==255)assert.equal(trigger.parameters.source.known,true);}
 assert.throws(()=>{trigger.parameters.source=254},api.M8ValidationError);assert.equal(trigger.parameters.source,null);
});
for(const range of ['6.5.x','6.6.x'])test(`embedded modulators retain context and independent parameters ${range}`,()=>{
 const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/songs/DEFAULT.m8s`));
 const instrument=fs.readFileSync(path.join(root,`fixtures/${range}/instruments/SAM_DEFAULT.m8i`));
 instrument.copy(bytes,80446,14,229);
 const song=api.readSong(bytes);
 const i=song.instruments[0],m=i.modulators[0],original=i.metadata.source.bytes;
 m.destination=3;m.amount=100;assert.equal(m.destination.label,'LOOP ST');
 const clone=i.clone();clone.modulators[0].amount=1;assert.equal(m.amount,100);
 assert.deepEqual(i.metadata.source.bytes,original);
});

test('owner-managed slot replacement, atomic failures, and independent copies',()=>{
 const i=owner('SAM'),other=owner('FM');
 for(const [name,type,values] of variants){
  const parameters=new api[name+'Parameters'](values);
  const m=i.setModulator(0,3,128,parameters);
  assert.ok(m instanceof api[name]);assert.equal(m.type,type);
  assert.equal(i.getModulator(0),m);assert.equal(i.modulators[0],m);
  assert.equal(m.instrument,i);assert.notEqual(m.parameters,parameters);
  assert.equal(m.destination.label,'LOOP ST');
  const foreign=other.setModulator(0,5,128,parameters);
  assert.equal(foreign.instrument,other);assert.equal(foreign.destination.label,'MOD 3');
  assert.notEqual(foreign.parameters,m.parameters);
  for(const args of [[-1,3,128,parameters],[4,3,128,parameters],[0.5,3,128,parameters],['0',3,128,parameters],[0,16,128,parameters],[0,3,256,parameters],[0,3,128,values],[0,3,128,m]]){
   assert.throws(()=>i.setModulator(...args),api.M8ValidationError);assert.equal(i.getModulator(0),m);
  }
  assert.throws(()=>{m.instrument=other},TypeError);
  const detached=m.clone();assert.equal(detached.instrument,i);assert.notEqual(detached,m);assert.equal(i.getModulator(0),m);
  const clone=i.clone();assert.equal(clone.getModulator(0).instrument,clone);assert.notEqual(clone.getModulator(0).parameters,m.parameters);
  const copied=fixtureConstruct(api.Sampler, i);assert.equal(copied.getModulator(0).instrument,copied);
  const oldSlots=i.modulators;
  const replacement=i.setModulator(0,3,128,parameters);
  m.amount=1;assert.equal(replacement.amount,128);assert.equal(oldSlots,i.modulators);assert.equal(oldSlots[0],replacement);
 }
 assert.throws(()=>i.getModulator(4),api.M8ValidationError);
 assert.throws(()=>owner('NONE').getModulator(0),api.M8ValidationError);
 assert.throws(()=>new api.LFO({destination:0,amount:0,parameters:{oscillator:0,trigger:0,frequency:0}}, {type:'sampler'}),api.M8ValidationError);
});
