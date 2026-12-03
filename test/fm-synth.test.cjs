'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {fmSynthView}=require('../dist/src/fm-synth');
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
for(const range of ['6.5.x','6.6.x'])test(`FmSynth ${range} baseline and retained raw data`,()=>{
  const bytes=bytesFor('FM_DEFAULT',range),file=parseM8(bytes),v=fmSynthView(file);
  assert.equal(v.type,'fm_synth');assert.equal(v.name,'FM_DEFAULT');
  assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
  assert.equal(v.parameters.algorithm.value,0);
  assert.equal(v.parameters.operators.length,4);
  for(const op of v.parameters.operators){assert.equal(op.shape.label,'SIN');assert.equal(op.ratio,1);assert.equal(op.ratioFine,0);assert.equal(op.level,128);assert.equal(op.feedback,0);assert.equal(op.modA,null);assert.equal(op.modB,null);}
  assert.deepEqual(v.parameters.modValues,[0,0,0,0]);
  assert.equal(v.transpose,true);assert.equal(v.tableTick,1);assert.equal(v.eqIndex,null);
  assert.deepEqual(v.filter,{type:known(0,'off','OFF'),cutoff:255,resonance:0});
  assert.deepEqual(v.amplifier,{amount:0,limit:known(0,'clip','CLIP'),pan:128});
  assert.deepEqual(v.mixer,{dry:192,modFx:0,delay:0,reverb:0});
  assert.equal(v.modulators.length,4);assert.equal(v.table.rows.length,16);
  assert.equal(v.raw,file.data.instrument);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('FM_PARAMS matches the firmware-versioned fixture manifest',()=>{
  const v=fmSynthView(parseM8(bytesFor('FM_PARAMS')));
  assert.equal(v.name,'FM_PARAMS');assert.equal(v.transpose,false);assert.equal(v.tableTick,2);assert.equal(v.eqIndex,127);
  assert.deepEqual(v.parameters.algorithm,known(11,'algorithm_0b','A+B+C+D'));
  const labels=['SW2','CLK','W09','W45'];
  for(const [i,op] of v.parameters.operators.entries()){
    assert.equal(op.shape.label,labels[i]);assert.equal(op.ratio,99-2*i);assert.equal(op.ratioFine,98-2*i);
    assert.equal(op.level,255-2*i);assert.equal(op.feedback,254-2*i);
    assert.equal(op.modA.label,`${i+1}>LEV`);assert.equal(op.modB.label,`${i+1}>FBK`);
  }
  assert.deepEqual(v.parameters.modValues,[247,246,245,244]);
  assert.equal(v.filter.type.label,'ZDF HP');assert.equal(v.filter.cutoff,243);assert.equal(v.filter.resonance,242);
  assert.deepEqual(v.amplifier,{amount:241,limit:known(8,'post_w3','POST:W3'),pan:240});
  assert.deepEqual(v.mixer,{dry:239,modFx:238,delay:237,reverb:236});
});
test('FmSynth modulation fixtures use owner-specific destinations',()=>{
  const a=fmSynthView(parseM8(bytesFor('FM_MODS_A'))),b=fmSynthView(parseM8(bytesFor('FM_MODS_B')));
  assert.deepEqual(a.modulators.map(m=>m.type),['tracking','trig_env','ahd_env','adsr_env']);
  assert.deepEqual(a.modulators.map(m=>m.destination.label),['MOD BINV','MOD BOTH','MOD RATE','MOD AMT']);
  assert.deepEqual(a.modulators[0].parameters,{source:known(2,'velocity_take','VEL.TAKE'),lowestValue:127,highestValue:126});
  assert.deepEqual(a.modulators[1].parameters,{attack:252,hold:251,decay:250,source:known(135,'track_8','TRACK 8')});
  assert.deepEqual(a.modulators[2].parameters,{attack:248,hold:247,decay:246});
  assert.deepEqual(a.modulators[3].parameters,{attack:244,decay:243,sustain:242,release:241});
  assert.equal(b.modulators[0].type,'lfo');assert.equal(b.modulators[0].parameters.oscillator.label,'DRUNK T');
  assert.equal(b.modulators[1].type,'drum_env');
  for(let value=0;value<16;value++){
    const bytes=bytesFor('FM_DEFAULT');bytes[0x4d]=value;
    const entry=c.fm_synth_6_0_1_destination[value];
    assert.deepEqual(fmSynthView(parseM8(bytes)).modulators[0].destination,entry?known(value,entry.id,entry.label):unknown(value));
  }
});
test('FM_TABLE resolves FmSynth commands and preserves numeric arguments',()=>{
  const bytes=bytesFor('FM_TABLE'),v=fmSynthView(parseM8(bytes));
  const labels=['VOL PIT FIN','ALG FM1 FM2','FM3 FM4 FIL','CUT RES AMP','LIM PAN SNC','ERR DRY SMX','SDL SRV ---'];
  for(const [i,row] of v.table.rows.entries()){
    assert.equal(row.transpose,255-i);assert.equal(row.volume,127-i);
    for(const [j,fx] of fxs(row).entries()){
      assert.equal(fx.command.label,i<7?labels[i].split(' ')[j]:'---');
      assert.equal(fx.value,bytes[0xe5+i*8+3+j*2]);
    }
  }
});
test('FM algorithm, shape and routing preserve unknown bytes in both formats',()=>{
  for(const range of ['6.5.x','6.6.x'])for(let value=0;value<256;value++){
    const bytes=bytesFor('FM_DEFAULT',range);bytes[0x20]=value;bytes[0x21]=value;bytes[0x35]=value;
    const file=parseM8(bytes),v=fmSynthView(file);
    for(const [actual,catalog] of [[v.parameters.algorithm,c.fm_synth_6_0_1_algorithm],[v.parameters.operators[0].shape,c.fm_synth_6_0_1_operator_shape],[v.parameters.operators[0].modA,c.fm_synth_6_0_1_operator_mod_slot]]){
      const entry=catalog[value];assert.deepEqual(actual,catalog===c.fm_synth_6_0_1_operator_mod_slot&&value===0?null:entry?known(value,entry.id,entry.label):unknown(value));assert.ok(Object.isFrozen(actual));
    }
    assert.deepEqual(Buffer.from(file.bytes),bytes);
    file.data.instrument.body.params.operatorShapes.operator1=0;assert.equal(v.parameters.operators[0].shape.value,value);
  }
});
test('FmSynth rejects another instrument or file kind',()=>{
  assert.throws(()=>fmSynthView(parseM8(bytesFor('SAM_DEFAULT'))),/requires a parsed FmSynth/);
  assert.throws(()=>fmSynthView({kind:'scale'}),/requires a parsed FmSynth/);
});
