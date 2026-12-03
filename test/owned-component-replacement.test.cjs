'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(v,p)=>fs.readFileSync(`${root}/fixtures/${v}/instruments/${p}_DEFAULT.m8i`);
const load=(v,p)=>api.readInstrument(bytes(v,p));
const ccKeys=n=>Array.from({length:n},(_,i)=>'cc'+String.fromCharCode(97+i));
const variants=[['External','EXT',4,[0x20,0x21,0x22,0x23,0x24,0x25,0x26]],['MIDIOut','MID',10,[0x1d,0x1e,0x1f,0x22,0x26,0x27]]];
for(const v of ['6.5.x','6.6.x'])for(const [name,prefix,count,offsets] of variants)test(`${v} ${name} parameters replace independently and preserve stored values`,()=>{
 const target=load(v,prefix),prior=target.parameters,raw=bytes(v,prefix);for(const offset of offsets)raw[offset]=200;
 const source=api.readInstrument(raw).parameters,keys=ccKeys(count);
 const keep=['metadata','table','modulators','filter','amplifier','mixer','name','transpose','tableTick','eqIndex'],before=keep.map(k=>target[k]);
 target.parameters=source;assert.notEqual(target.parameters,prior);assert.notEqual(target.parameters,source);assert.deepEqual(target.parameters,source);
 for(const key of keys)assert.notEqual(target.parameters[key],source[key]);
 const old=target.parameters;target.parameters=old;assert.notEqual(target.parameters,old);assert.deepEqual(target.parameters,old);
 for(const bad of [null,undefined,{},[],true,1,{...source},load(v,prefix==='EXT'?'MID':'EXT').parameters,Object.create(api[name+'Parameters'].prototype)]){const current=target.parameters;assert.throws(()=>{target.parameters=bad},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===name+'.parameters');assert.equal(target.parameters,current)}
 assert.equal(target.parameters.port.value,200);assert.throws(()=>{target.parameters.port=200},api.M8ValidationError);assert.throws(()=>{target.parameters.channel=200},api.M8ValidationError);
 for(const copy of [target.clone(),new api[name](target)]){assert.deepEqual(copy.parameters,target.parameters);for(const key of keys)assert.notEqual(copy.parameters[key],target.parameters[key]);copy.parameters.cca.value=1;assert.equal(target.parameters.cca.value,200)}
 const songRaw=fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`),song=api.readSong(songRaw),installed=song.setInstrument(0,target),mappings=song.midiMappings;
 installed.parameters=source;for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){assert.deepEqual(copy.instruments[0].parameters,source);copy.instruments[0].parameters.cca.value=1;assert.equal(installed.parameters.cca.value,200)}
 assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),songRaw);
 source.cca.value=2;prior.channel=1;old.cca.value=3;assert.equal(target.parameters.cca.value,200);
 keep.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const v of ['6.5.x','6.6.x'])for(const [name,prefix,count,offsets] of variants)test(`${v} ${name} all named CC replacements enforce destination policy`,()=>{
 const target=load(v,prefix).parameters,context=prefix==='EXT'?'external':'midi_out',otherContext=prefix==='EXT'?'midi_out':'external';
 const raw=bytes(v,prefix);for(const offset of offsets)raw[offset]=200;const unknown=api.readInstrument(raw).parameters.cca;
 for(const key of ccKeys(count)){
  const prior=target[key],siblings=ccKeys(count).filter(k=>k!==key).map(k=>[k,target[k]]);
  target[key]=unknown;assert.notEqual(target[key],unknown);assert.deepEqual(target[key],unknown);const retained=target[key];target[key]=retained;assert.notEqual(target[key],retained);
  assert.throws(()=>{target[key].value=200},api.M8ValidationError);
  for(const bad of [null,{},[],{cc:1,value:2},Object.create(api.CustomCC.prototype),target]){const current=target[key];assert.throws(()=>{target[key]=bad},api.M8ValidationError);assert.equal(target[key],current)}
  const foreign=new api.CustomCC({cc:74,value:127},otherContext);target[key]=foreign;assert.notEqual(target[key],foreign);assert.equal(target[key].cc,74);
  foreign.value=1;assert.equal(target[key].value,127);prior.value=1;retained.value=1;assert.equal(target[key].value,127);
  if(context==='external'){assert.throws(()=>{target[key].cc=null},api.M8ValidationError);const current=target[key];assert.throws(()=>{target[key]=new api.CustomCC({cc:null,value:0},'midi_out')},api.M8ValidationError);assert.equal(target[key],current)}else{target[key].cc=null;assert.equal(target[key].value,127);assert.throws(()=>{foreign.cc=null},api.M8ValidationError)}
  const copy=target.clone();assert.notEqual(copy[key],target[key]);assert.deepEqual(copy[key],target[key]);copy[key].value=0;assert.equal(target[key].value,127);
  for(const [k,obj] of siblings)assert.equal(target[k],obj);
 }
 const otherRaw=bytes(v,prefix==='EXT'?'MID':'EXT');for(const offset of variants.find(x=>x[1]!==prefix)[3])otherRaw[offset]=200;
 const foreignUnknown=api.readInstrument(otherRaw).parameters.cca,current=target.cca;
 assert.throws(()=>{target.cca=foreignUnknown},api.M8ValidationError);assert.equal(target.cca,current);
});
const mods=[['AHDEnvelope',{attack:1,hold:2,decay:3}],['ADSREnvelope',{attack:1,decay:2,sustain:3,release:4}],['DrumEnvelope',{peak:1,body:2,decay:3}],['LFO',{oscillator:0,trigger:0,frequency:3}],['TriggerEnvelope',{attack:1,hold:2,decay:3,source:255}],['Tracking',{source:0,lowestValue:1,highestValue:127}]];
for(const v of ['6.5.x','6.6.x'])for(const [name,options] of mods)test(`${v} ${name} parameter replacement retains owner and controls`,()=>{
 const owner=load(v,'SAM'),P=api[name+'Parameters'],source=new P(options);owner.setModulator(0,0,127,source);const mod=owner.modulators[0],prior=mod.parameters;
 mod.parameters=source;assert.equal(mod.instrument,owner);assert.equal(mod.destination.value,0);assert.equal(mod.amount,127);assert.notEqual(mod.parameters,source);assert.deepEqual(mod.parameters,source);
 const current=mod.parameters;mod.parameters=current;assert.notEqual(mod.parameters,current);
 const numericKey=Object.keys(options).find(k=>typeof mod.parameters[k]==='number');source[numericKey]=0;prior[numericKey]=0;assert.equal(mod.parameters[numericKey],options[numericKey]);
 for(const bad of [null,{},options,owner.parameters,Object.create(P.prototype),new api.MixerParameters({dry:0,modFx:0,delay:0,reverb:0})]){const before=mod.parameters;assert.throws(()=>{mod.parameters=bad},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===name+'.parameters');assert.equal(mod.parameters,before)}
 const cloned=owner.clone();assert.equal(cloned.modulators[0].instrument,cloned);assert.notEqual(cloned.modulators[0].parameters,mod.parameters);assert.deepEqual(cloned.modulators[0].parameters,mod.parameters);
 cloned.modulators[0].parameters[numericKey]=0;assert.equal(mod.parameters[numericKey],options[numericKey]);
 assert.equal(mod.clone().instrument,owner);assert.deepEqual(mod.clone().parameters,mod.parameters);
});
for(const v of ['6.5.x','6.6.x'])test(`${v} modulator parameter unknowns survive replacement`,()=>{
 for(const [type,name] of [[3,'LFO'],[4,'TriggerEnvelope'],[5,'Tracking']]){
  const raw=bytes(v,'WAV');raw[0x4d]=type<<4;for(let offset=0x4f;offset<=0x52;offset++)raw[offset]=200;
  const source=api.readInstrument(raw).modulators[0].parameters,owner=load(v,'SAM');owner.setModulator(0,0,127,new api[name+'Parameters'](mods.find(x=>x[0]===name)[1]));
  const target=owner.modulators[0];target.parameters=source;assert.deepEqual(target.parameters,source);assert.notEqual(target.parameters,source);assert.deepEqual(owner.clone().modulators[0].parameters,source);
  const field=name==='LFO'?'oscillator':'source';assert.equal(target.parameters[field].value,200);assert.throws(()=>{target.parameters[field]=200},api.M8ValidationError);
  if(name==='Tracking'){assert.equal(target.parameters.lowestValue,200);assert.equal(target.parameters.highestValue,200);assert.throws(()=>{target.parameters.lowestValue=200},api.M8ValidationError)}
 }
});
const roles=['background','textEmpty','textInfo','textDefault','textValue','textTitles','playMarkers','cursor','selection','scopeSlider','meterLow','meterMid','meterPeak'];
for(const v of ['6.5.x','6.6.x'])test(`${v} all Theme roles support independent Color replacement`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/${v}/themes/DEFAULT.m8t`),theme=api.readTheme(raw),metadata=theme.metadata;
 for(const role of roles){
  const source=new api.Color({r:0,g:128,b:255}),prior=theme[role],siblings=roles.filter(k=>k!==role).map(k=>[k,theme[k]]);theme[role]=source;
  assert.notEqual(theme[role],source);assert.deepEqual(theme[role],source);const current=theme[role];theme[role]=current;assert.notEqual(theme[role],current);
  source.r=1;prior.g=2;assert.deepEqual([theme[role].r,theme[role].g,theme[role].b],[0,128,255]);
  for(const bad of [null,{},[],{r:0,g:0,b:0},Object.create(api.Color.prototype)]){const before=theme[role];assert.throws(()=>{theme[role]=bad},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Theme.'+role);assert.equal(theme[role],before)}
  for(const copy of [theme.clone(),new api.Theme(theme)]){assert.notEqual(copy[role],theme[role]);assert.deepEqual(copy[role],theme[role]);copy[role].setHSV({h:0,s:0,v:0});assert.equal(theme[role].b,255)}
  for(const [k,c] of siblings)assert.equal(theme[k],c);assert.throws(()=>{delete theme[role]},TypeError);
 }
 assert.deepEqual(Object.keys(theme).filter(k=>k!=='metadata'),roles);assert.throws(()=>{theme.other=new api.Color({r:0,g:0,b:0})},TypeError);assert.equal(theme.metadata,metadata);assert.deepEqual(Buffer.from(theme.metadata.source.bytes),raw);
});
