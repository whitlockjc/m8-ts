'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {externalView}=require('../dist/src/external');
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
for(const range of ['6.5.x','6.6.x'])test(`External ${range} baseline and retained raw data`,()=>{
  const bytes=bytesFor('EXT_DEFAULT',range),file=parseM8(bytes),v=externalView(file);
  assert.equal(v.type,'external');assert.equal(v.name,'EXT_DEFAULT');
  assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
  assert.deepEqual(v.parameters,{input:known(0,'line_in_stereo','LINE-IN STEREO'),port:known(1,'midi_usb','MIDI+USB'),channel:1,bank:null,programChange:null,customCcs:[1,2,3,4].map(cc=>({cc,value:null}))});
  assert.equal(v.transpose,true);assert.equal(v.tableTick,1);assert.equal(v.eqIndex,null);
  assert.deepEqual(v.filter,{type:known(0,'off','OFF'),cutoff:255,resonance:0});
  assert.deepEqual(v.amplifier,{amount:0,limit:known(0,'clip','CLIP'),pan:128});
  assert.deepEqual(v.mixer,{dry:192,modFx:0,delay:0,reverb:0});
  assert.equal(v.modulators.length,4);assert.equal(v.table.rows.length,16);
  assert.equal(v.raw,file.data.instrument);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('EXT_PARAMS matches the firmware-versioned fixture manifest',()=>{
  const v=externalView(parseM8(bytesFor('EXT_PARAMS')));
  assert.equal(v.name,'EXT_PARAMS');assert.equal(v.transpose,false);assert.equal(v.tableTick,2);assert.equal(v.eqIndex,127);
  assert.deepEqual(v.parameters,{input:known(8,'all_right','ALL RIGHT'),port:known(3,'usb','USB'),channel:16,bank:127,programChange:126,customCcs:[{cc:125,value:124},{cc:2,value:null},{cc:3,value:null},{cc:123,value:122}]});
  assert.equal(v.filter.type.label,'ZDF HP');assert.equal(v.filter.cutoff,254);assert.equal(v.filter.resonance,253);
  assert.deepEqual(v.amplifier,{amount:252,limit:known(8,'post_w3','POST:W3'),pan:251});
  assert.deepEqual(v.mixer,{dry:250,modFx:249,delay:248,reverb:247});
});
test('External modulation fixtures use owner-specific destinations',()=>{
  const a=externalView(parseM8(bytesFor('EXT_MODS_A'))),b=externalView(parseM8(bytesFor('EXT_MODS_B')));
  assert.deepEqual(a.modulators.map(m=>m.type),['tracking','trig_env','ahd_env','adsr_env']);
  assert.deepEqual(a.modulators.map(m=>m.destination.label),['MOD BINV','MOD BOTH','MOD RATE','MOD AMT']);
  assert.deepEqual(a.modulators[0].parameters,{source:known(2,'velocity_take','VEL.TAKE'),lowestValue:127,highestValue:126});
  assert.deepEqual(a.modulators[1].parameters,{attack:252,hold:251,decay:250,source:known(135,'track_8','TRACK 8')});
  assert.deepEqual(a.modulators[2].parameters,{attack:248,hold:247,decay:246});
  assert.deepEqual(a.modulators[3].parameters,{attack:244,decay:243,sustain:242,release:241});
  assert.equal(b.modulators[0].type,'lfo');assert.equal(b.modulators[0].parameters.oscillator.label,'DRUNK T');
  assert.equal(b.modulators[1].type,'drum_env');
  for(let value=0;value<16;value++){
    const bytes=bytesFor('EXT_DEFAULT');bytes[0x4d]=value;
    const entry=c.external_6_0_1_destination[value];
    assert.deepEqual(externalView(parseM8(bytes)).modulators[0].destination,entry?known(value,entry.id,entry.label):unknown(value));
  }
});
test('EXT_TABLE resolves External commands and preserves numeric arguments',()=>{
  const bytes=bytesFor('EXT_TABLE'),v=externalView(parseM8(bytes));
  const labels=['VOL PIT MPB','MPG CCA CCB','CCC CCD FIL','CUT RES AMP','LIM PAN ADD','CHD DRY SMX','SDL SRV ---'];
  for(const [i,row] of v.table.rows.entries()){
    assert.equal(row.transpose,255-i);assert.equal(row.volume,127-i);
    for(const [j,fx] of fxs(row).entries()){
      assert.equal(fx.command.label,i<7?labels[i].split(' ')[j]:'---');
      assert.equal(fx.value,bytes[0xe5+i*8+3+j*2]);
    }
  }
});
test('External input and port byte domains preserve unknowns and original bytes',()=>{
  for(const range of ['6.5.x','6.6.x'])for(let value=0;value<256;value++){
    const bytes=bytesFor('EXT_DEFAULT',range);bytes[0x20]=value;bytes[0x21]=value;bytes[0x23]=value;bytes[0x24]=value;bytes[0x26]=value;
    const file=parseM8(bytes),v=externalView(file);
    for(const [actual,catalog] of [[v.parameters.input,c.external_6_0_1_input],[v.parameters.port,c.external_6_0_1_port]]){
      const entry=catalog[value];assert.deepEqual(actual,entry?known(value,entry.id,entry.label):unknown(value));assert.ok(Object.isFrozen(actual));
    }
    for(const actual of [v.parameters.bank,v.parameters.programChange,v.parameters.customCcs[0].value])assert.equal(actual,value===255?null:value);
    assert.deepEqual(Buffer.from(file.bytes),bytes);
    file.data.instrument.body.params.customCcs[0].value=0;assert.equal(v.parameters.customCcs[0].value,value===255?null:value);
  }
});
test('External rejects another instrument or file kind',()=>{
  assert.throws(()=>externalView(parseM8(bytesFor('SAM_DEFAULT'))),/requires a parsed External/);
  assert.throws(()=>externalView({kind:'scale'}),/requires a parsed External/);
});
