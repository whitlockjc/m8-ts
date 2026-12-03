'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const api=require('../dist/src'), {root}=require('../scripts/source.cjs');
const {resolveTableCommand}=require('../dist/src/table');
const {catalogs}=require('../dist/src/values');
const load=prefix=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${prefix}_TABLE.m8i`));
for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT','MID'])test(`${prefix}: exact labels and canonical IDs select the contextual command byte`,()=>{
 const owner=load(prefix),fx=new api.FX({command:255,value:173});
 const types=owner.modulators.map(m=>m.type);
 for(let byte=0;byte<256;byte++){
  const expected=resolveTableCommand(byte,owner.type,types);
  fx.command=byte;
  assert.equal(fx.commandDisplay(owner),expected.known?expected.label:'---');
  if(!expected.known)continue;
  for(const name of new Set([expected.id,expected.label])){
   const command=api.FX.resolveCommand(name,owner);assert.deepEqual(command,byte===255?null:expected);assert.ok(Object.isFrozen(command));
   fx.setCommand(name,owner);assert.equal(fx.command,byte===255?null:byte);assert.equal(fx.value,173);
  }
 }
});
test('shared commands and unset require no instrument; named lookup never mutates an instance',()=>{
 const fx=new api.FX({command:0x83,value:255});
 for(const [name,byte,label] of [['ARP',0,'ARP'],['arpeggio',0,'ARP'],['EQI',0x42,'EQI'],['unset',255,'---'],['---',255,'---']]){
  assert.equal(api.FX.resolveCommand(name)?.value ?? null,byte===255?null:byte);assert.equal(fx.command,0x83);
  const copy=fx.clone();copy.setCommand(name);assert.equal(copy.command,byte===255?null:byte);assert.equal(copy.commandDisplay(),label);assert.equal(copy.value,255);
 }
 assert.equal(fx.commandDisplay(),'---');assert.equal('instrument' in fx,false);
});
test('missing, incorrect and invalid contexts fail atomically with actionable validation errors',()=>{
 const fx=new api.FX({command:0xfe,value:0xd3}),wav=load('WAV');
 const none=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/NONE_DEFAULT.m8i`));
 for(const name of ['PLY','AT1','mod_1_parameter_2']){
  assert.throws(()=>api.FX.resolveCommand(name),e=>e instanceof api.M8ValidationError && diagnosticLocation(e)==='FX.resolveCommand.instrument' && /active Instrument/.test(e.expected));
  assert.throws(()=>fx.setCommand(name),e=>e instanceof api.M8ValidationError && diagnosticLocation(e)==='FX.setCommand.instrument');
 }
 assert.throws(()=>fx.setCommand('PLY',wav),e=>e instanceof api.M8ValidationError && diagnosticLocation(e)==='FX.setCommand.name');
 for(const name of ['',undefined,1,{},'ply',' PLY','PLY ','made_up'])assert.throws(()=>fx.setCommand(name,load('SAM')),api.M8ValidationError);
 for(const context of [null,'sampler',{},none]){
  assert.throws(()=>fx.commandDisplay(context),api.M8ValidationError);
  assert.throws(()=>api.FX.resolveCommand('ARP',context),api.M8ValidationError);
  assert.throws(()=>fx.setCommand('ARP',context),api.M8ValidationError);
 }
 assert.equal(fx.command,0xfe);assert.equal(fx.value,0xd3);
});
test('all six modulator types resolve names in each of four actual slots',()=>{
 const variants=[['AHDEnvelope',{attack:0,hold:0,decay:128}],['ADSREnvelope',{attack:0,decay:0,sustain:255,release:0}],['DrumEnvelope',{peak:0,body:0,decay:0}],['LFO',{oscillator:0,trigger:0,frequency:16}],['TriggerEnvelope',{attack:0,hold:0,decay:0,source:255}],['Tracking',{source:0,lowestValue:0,highestValue:127}]];
 const owner=load('SAM'),fx=new api.FX({command:255,value:0x10});
 for(const [name,values] of variants)for(let slot=0;slot<4;slot++){
  owner.setModulator(slot,0,128,new api[name+'Parameters'](values));
  for(let parameter=0;parameter<5;parameter++){
   const byte=0x92+slot*5+parameter;
   const expected=resolveTableCommand(byte,owner.type,owner.modulators.map(m=>m.type));
   assert.equal(expected.known,true);
   fx.setCommand(expected.label,owner);assert.equal(fx.command,byte===255?null:byte);assert.equal(fx.commandDisplay(owner),expected.label);
   assert.equal(api.FX.resolveCommand(expected.id,owner).value,byte);
   assert.equal(fx.commandDisplay(),'---');assert.equal(fx.value,0x10);
  }
 }
});
test('modulator replacement changes interpretation, never stored bytes or retained context',()=>{
 const owner=load('SAM'),fx=new api.FX({command:255,value:16});
 owner.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));
 fx.setCommand('AT1',owner);assert.equal(fx.command,0x93);assert.equal(fx.commandDisplay(owner),'AT1');
 owner.setModulator(0,0,128,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));
 assert.notEqual(fx.commandDisplay(owner),'AT1');assert.equal(fx.command,0x93);
 assert.throws(()=>fx.setCommand('AT1',owner),api.M8ValidationError);
 assert.equal(fx.command,0x93);assert.equal(fx.value,16);assert.equal(fx.commandDisplay(),'---');
 assert.equal(fx.clone().commandDisplay(),'---');
});
test('ambiguous exact labels are rejected rather than selecting the first matching byte',()=>{
 // Verified catalogs currently have no collisions. Inject one locally to exercise
 // the defensive contract without changing generated files or canonical schemas.
 const catalog=catalogs.sequencing_6_5_0_fx_command,original=catalog[1];
 const fx=new api.FX({command:0x83,value:16});
 try{
  catalog[1]={...original,label:'ARP'};
  assert.throws(()=>api.FX.resolveCommand('ARP'),e=>e instanceof api.M8ValidationError && /unambiguous/.test(e.expected));
  assert.throws(()=>fx.setCommand('ARP'),api.M8ValidationError);
  assert.equal(fx.command,0x83);assert.equal(fx.value,16);
  assert.equal(api.FX.resolveCommand('arpeggio').value,0);
 }finally{catalog[1]=original;}
});
