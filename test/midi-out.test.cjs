'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {midiOutView}=require('../dist/src/midi-out');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {parseM8}=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {catalogs:c}=require('../dist/generated/catalogs');
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
const known=(value,id,label)=>({known:true,value,id,label});
const unknown=value=>({known:false,value,id:undefined,label:undefined});
for(const range of ['6.5.x','6.6.x'])test(`MIDI Out ${range} baseline`,()=>{
  const bytes=bytesFor('MID_DEFAULT',range),file=parseM8(bytes),v=midiOutView(file);
  assert.equal(v.type,'midi_out');assert.equal(v.name,'MID_DEFAULT');
  assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
  assert.deepEqual(v.parameters,{port:known(0,'midi_usb','MIDI+USB'),channel:1,bank:null,programChange:null,customCcs:Array.from({length:10},()=>({cc:null,value:null}))});
  assert.equal(v.transpose,true);assert.equal(v.tableTick,1);assert.equal(v.eqIndex,null);
  for(const group of ['filter','amplifier','mixer'])assert.equal(group in v,false);
  assert.equal(v.modulators.length,4);assert.equal(v.table.rows.length,16);
  assert.equal(v.raw,file.data.instrument);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('MID_PARAMS retains stored values without interpreting legacy display-label discrepancy',()=>{
  const v=midiOutView(parseM8(bytesFor('MID_PARAMS')));
  assert.equal(v.name,'MID_PARAMS');assert.equal(v.transpose,false);assert.equal(v.tableTick,2);
  assert.deepEqual(v.parameters.port,known(3,'internal','INTERNAL'));
  assert.equal(v.parameters.channel,16);assert.equal(v.parameters.bank,127);assert.equal(v.parameters.programChange,126);
  assert.deepEqual(v.parameters.customCcs[0],{cc:125,value:124});
  assert.deepEqual(v.parameters.customCcs[9],{cc:123,value:122});
  for(const cc of v.parameters.customCcs.slice(1,9))assert.deepEqual(cc,{cc:null,value:null});
});
test('MIDI Out modulation fixtures and all destination nibbles use owner context',()=>{
  const a=midiOutView(parseM8(bytesFor('MID_MODS_A'))),b=midiOutView(parseM8(bytesFor('MID_MODS_B')));
  assert.deepEqual(a.modulators.map(m=>m.type),['tracking','trig_env','ahd_env','adsr_env']);
  assert.deepEqual(a.modulators.map(m=>m.destination.label),['MOD BINV','MOD BOTH','MOD RATE','MOD AMT']);
  assert.equal(a.modulators[1].parameters.source.label,'TRACK 8');
  assert.equal(b.modulators[0].parameters.oscillator.label,'DRUNK T');assert.equal(b.modulators[1].type,'drum_env');
  for(let value=0;value<16;value++){
    const bytes=bytesFor('MID_DEFAULT');bytes[0x4d]=value;
    const entry=c.midi_out_6_0_1_destination[value];
    assert.deepEqual(midiOutView(parseM8(bytes)).modulators[0].destination,entry?known(value,entry.id,entry.label):unknown(value));
  }
});
test('MID_TABLE resolves MIDI commands and preserves all arguments',()=>{
  const bytes=bytesFor('MID_TABLE'),v=midiOutView(parseM8(bytes));
  const labels=['VOL PIT MPG','MPB ADD CHD','CCA CCB CCC','CCD CCE CCF','CCG CCH CCI','CCJ --- ---'];
  for(const [i,row] of v.table.rows.entries()){
    assert.equal(row.transpose,255-i);assert.equal(row.volume,127-i);
    for(const [j,fx] of fxs(row).entries()){
      assert.equal(fx.command.label,i<6?labels[i].split(' ')[j]:'---');
      assert.equal(fx.value,bytes[0xe5+i*8+3+j*2]);
    }
  }
});
test('MIDI Out port and unset domains preserve zero, unknown bytes and snapshots',()=>{
  for(const range of ['6.5.x','6.6.x'])for(let value=0;value<256;value++){
    const bytes=bytesFor('MID_DEFAULT',range);
    bytes[0x1d]=value; // params begin directly after general settings
    bytes[0x1f]=value;bytes[0x22]=value;bytes[0x26]=value;bytes[0x27]=value;
    const file=parseM8(bytes),v=midiOutView(file),entry=c.midi_out_6_0_1_port[value];
    assert.deepEqual(v.parameters.port,entry?known(value,entry.id,entry.label):unknown(value));assert.ok(Object.isFrozen(v.parameters.port));
    for(const actual of [v.parameters.bank,v.parameters.programChange,v.parameters.customCcs[0].cc,v.parameters.customCcs[0].value])assert.equal(actual,value===255?null:value);
    assert.deepEqual(Buffer.from(file.bytes),bytes);
    file.data.instrument.body.params.customCcs[0].cc=0;assert.equal(v.parameters.customCcs[0].cc,value===255?null:value);
  }
});
test('MIDI Out rejects another instrument or file kind',()=>{
  assert.throws(()=>midiOutView(parseM8(bytesFor('EXT_DEFAULT'))),/requires a parsed MidiOut/);
  assert.throws(()=>midiOutView({kind:'scale'}),/requires a parsed MidiOut/);
});
