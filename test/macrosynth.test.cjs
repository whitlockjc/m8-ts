'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {macrosynthView}=require('../dist/src/macrosynth');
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
for(const range of ['6.5.x','6.6.x'])test(`Macrosynth ${range} baseline and retained raw data`,()=>{
  const bytes=bytesFor('MAC_DEFAULT',range),file=parseM8(bytes),v=macrosynthView(file);
  assert.equal(v.type,'macrosynth');assert.equal(v.name,'MAC_DEFAULT');
  assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
  assert.deepEqual(v.parameters,{shape:known(0,'csaw','CSAW'),timbre:128,color:128,degrade:0,redux:0});
  assert.equal(v.transpose,true);assert.equal(v.tableTick,1);assert.equal(v.eqIndex,null);
  assert.deepEqual(v.filter,{type:known(0,'off','OFF'),cutoff:255,resonance:0});
  assert.deepEqual(v.amplifier,{amount:0,limit:known(0,'clip','CLIP'),pan:128});
  assert.deepEqual(v.mixer,{dry:192,modFx:0,delay:0,reverb:0});
  assert.equal(v.modulators.length,4);assert.equal(v.table.rows.length,16);
  assert.equal(v.raw,file.data.instrument);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('MAC_PARAMS matches the firmware-versioned fixture manifest',()=>{
  const v=macrosynthView(parseM8(bytesFor('MAC_PARAMS')));
  assert.equal(v.name,'MAC_PARAMS');assert.equal(v.transpose,false);assert.equal(v.tableTick,2);assert.equal(v.eqIndex,127);
  assert.deepEqual(v.parameters,{shape:known(47,'morse_noise','MORSE NOISE'),timbre:255,color:254,degrade:253,redux:252});
  assert.equal(v.filter.type.label,'ZDF HP');assert.equal(v.filter.type.value,7);
  assert.equal(v.filter.cutoff,251);assert.equal(v.filter.resonance,250);
  assert.deepEqual(v.amplifier,{amount:249,limit:known(8,'post_w3','POST:W3'),pan:248});
  assert.deepEqual(v.mixer,{dry:247,modFx:246,delay:245,reverb:244});
});
test('Macrosynth modulation fixtures use owner-specific destinations',()=>{
  const a=macrosynthView(parseM8(bytesFor('MAC_MODS_A'))),b=macrosynthView(parseM8(bytesFor('MAC_MODS_B')));
  assert.deepEqual(a.modulators.map(m=>m.type),['tracking','trig_env','ahd_env','adsr_env']);
  assert.deepEqual(a.modulators.map(m=>m.destination.label),['MOD BINV','MOD BOTH','MOD RATE','MOD AMT']);
  assert.deepEqual(a.modulators[0].parameters,{source:known(2,'velocity_take','VEL.TAKE'),lowestValue:127,highestValue:126});
  assert.deepEqual(a.modulators[1].parameters,{attack:252,hold:251,decay:250,source:known(135,'track_8','TRACK 8')});
  assert.deepEqual(a.modulators[2].parameters,{attack:248,hold:247,decay:246});
  assert.deepEqual(a.modulators[3].parameters,{attack:244,decay:243,sustain:242,release:241});
  assert.equal(b.modulators[0].type,'lfo');assert.equal(b.modulators[0].parameters.oscillator.label,'DRUNK T');
  assert.equal(b.modulators[1].type,'drum_env');
  for(let value=0;value<16;value++){
    const bytes=bytesFor('MAC_DEFAULT');bytes[0x4d]=value;
    const entry=c.macrosynth_6_0_1_destination[value];
    assert.deepEqual(macrosynthView(parseM8(bytes)).modulators[0].destination,entry?known(value,entry.id,entry.label):unknown(value));
  }
});
test('MAC_TABLE resolves Macrosynth commands and preserves argument bytes',()=>{
  const bytes=bytesFor('MAC_TABLE'),v=macrosynthView(parseM8(bytes));
  const labels=['VOL PIT FIN','OSC TBR COL','DEG RED FIL','CUT RES AMP','LIM PAN TRG','ERR DRY SMX','SDL SRV ---'];
  for(const [i,row] of v.table.rows.entries()){
    assert.equal(row.transpose,255-i);assert.equal(row.volume,127-i);
    for(const [j,fx] of fxs(row).entries()){
      assert.equal(fx.command.label,i<7?labels[i].split(' ')[j]:'---');
      assert.equal(typeof fx.value === 'number' ? fx.value : fx.value.value,bytes[0xe5+i*8+3+j*2]);
    }
  }
});
test('Macrosynth shape and filter byte domains retain unknown codes without changing bytes',()=>{
  for(const range of ['6.5.x','6.6.x'])for(let value=0;value<256;value++){
    const bytes=bytesFor('MAC_DEFAULT',range);bytes[0x20]=value;bytes[0x25]=value;
    const file=parseM8(bytes),v=macrosynthView(file);
    for(const [actual,catalog] of [[v.parameters.shape,c.macrosynth_6_0_1_shape],[v.filter.type,c.parameters_6_0_1_filter_type]]){
      const entry=catalog===c.parameters_6_0_1_filter_type && value>7 ? undefined : catalog[value];assert.deepEqual(actual,entry?known(value,entry.id,entry.label):unknown(value));assert.ok(Object.isFrozen(actual));
    }
    assert.deepEqual(Buffer.from(file.bytes),bytes);
    file.data.instrument.body.params.shape=0;assert.equal(v.parameters.shape.value,value);
  }
});
test('Macrosynth rejects another instrument or file kind',()=>{
  assert.throws(()=>macrosynthView(parseM8(bytesFor('SAM_DEFAULT'))),/requires a parsed Macrosynth/);
  assert.throws(()=>macrosynthView({kind:'scale'}),/requires a parsed Macrosynth/);
});
