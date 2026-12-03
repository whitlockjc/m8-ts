'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {wavsynthView}=require('../dist/src/wavsynth');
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
for(const range of ['6.5.x','6.6.x'])test(`Wavsynth ${range} baseline and retained raw data`,()=>{
  const bytes=bytesFor('WAV_DEFAULT',range),file=parseM8(bytes),v=wavsynthView(file);
  assert.equal(v.type,'wavsynth');assert.equal(v.name,'WAV_DEFAULT');
  assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
  assert.deepEqual(v.parameters,{shape:known(0,'pulse_12_percent','PULSE 12%'),size:32,mult:0,warp:0,scan:0});
  assert.equal(v.transpose,true);assert.equal(v.tableTick,1);assert.equal(v.eqIndex,null);
  assert.deepEqual(v.filter,{type:known(0,'off','OFF'),cutoff:255,resonance:0});
  assert.deepEqual(v.amplifier,{amount:0,limit:known(0,'clip','CLIP'),pan:128});
  assert.deepEqual(v.mixer,{dry:192,modFx:0,delay:0,reverb:0});
  assert.equal(v.modulators.length,4);assert.equal(v.table.rows.length,16);
  assert.equal(v.raw,file.data.instrument);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('WAV_PARAMS matches the firmware-versioned fixture manifest',()=>{
  const v=wavsynthView(parseM8(bytesFor('WAV_PARAMS')));
  assert.equal(v.name,'WAV_PARAMS');assert.equal(v.transpose,false);assert.equal(v.tableTick,2);assert.equal(v.eqIndex,127);
  assert.deepEqual(v.parameters,{shape:known(69,'vox_voxsynth','WT-VOX:VOXSYNTH'),size:255,mult:254,warp:253,scan:252});
  assert.equal(v.filter.type.label,'WAV BS');assert.equal(v.filter.type.value,11);
  assert.equal(v.filter.cutoff,251);assert.equal(v.filter.resonance,250);
  assert.deepEqual(v.amplifier,{amount:249,limit:known(8,'post_w3','POST:W3'),pan:248});
  assert.deepEqual(v.mixer,{dry:247,modFx:246,delay:245,reverb:244});
});
test('Wavsynth modulation fixtures use owner-specific destinations',()=>{
  const a=wavsynthView(parseM8(bytesFor('WAV_MODS_A'))),b=wavsynthView(parseM8(bytesFor('WAV_MODS_B')));
  assert.deepEqual(a.modulators.map(m=>m.type),['tracking','trig_env','ahd_env','adsr_env']);
  assert.deepEqual(a.modulators.map(m=>m.destination.label),['MOD BINV','MOD BOTH','MOD RATE','MOD AMT']);
  assert.deepEqual(a.modulators[0].parameters,{source:known(2,'velocity_take','VEL.TAKE'),lowestValue:127,highestValue:126});
  assert.deepEqual(a.modulators[1].parameters,{attack:252,hold:251,decay:250,source:known(135,'track_8','TRACK 8')});
  assert.deepEqual(a.modulators[2].parameters,{attack:248,hold:247,decay:246});
  assert.deepEqual(a.modulators[3].parameters,{attack:244,decay:243,sustain:242,release:241});
  assert.equal(b.modulators[0].type,'lfo');assert.equal(b.modulators[0].parameters.oscillator.label,'DRUNK T');
  assert.equal(b.modulators[1].type,'drum_env');
  for(let value=0;value<16;value++){
    const bytes=bytesFor('WAV_DEFAULT');bytes[0x4d]=value;
    const entry=c.wavsynth_6_0_1_destination[value];
    assert.deepEqual(wavsynthView(parseM8(bytes)).modulators[0].destination,entry?known(value,entry.id,entry.label):unknown(value));
  }
});
test('WAV_TABLE resolves Wavsynth commands and preserves numeric arguments',()=>{
  const bytes=bytesFor('WAV_TABLE'),v=wavsynthView(parseM8(bytes));
  const labels=['VOL PIT FIN','OSC SIZ MUL','WRP SCN FIL','CUT RES AMP','LIM PAN SNC','ERR DRY SMX','SDL SRV ---'];
  for(const [i,row] of v.table.rows.entries()){
    assert.equal(row.transpose,255-i);assert.equal(row.volume,127-i);
    for(const [j,fx] of fxs(row).entries()){
      assert.equal(fx.command.label,i<7?labels[i].split(' ')[j]:'---');
      assert.equal(typeof fx.value === 'number' ? fx.value : fx.value.value,bytes[0xe5+i*8+3+j*2]);
    }
  }
});
test('Wavsynth shape and filter byte domains retain unknown codes without changing bytes',()=>{
  for(const range of ['6.5.x','6.6.x'])for(let value=0;value<256;value++){
    const bytes=bytesFor('WAV_DEFAULT',range);bytes[0x20]=value;bytes[0x25]=value;
    const file=parseM8(bytes),v=wavsynthView(file);
    for(const [actual,catalog] of [[v.parameters.shape,c.wavsynth_6_0_1_shape],[v.filter.type,c.parameters_6_0_1_filter_type]]){
      const entry=catalog[value];assert.deepEqual(actual,entry?known(value,entry.id,entry.label):unknown(value));assert.ok(Object.isFrozen(actual));
    }
    assert.deepEqual(Buffer.from(file.bytes),bytes);
    file.data.instrument.body.params.shape=0;assert.equal(v.parameters.shape.value,value);
  }
});
test('Wavsynth rejects another instrument or file kind',()=>{
  assert.throws(()=>wavsynthView(parseM8(bytesFor('SAM_DEFAULT'))),/requires a parsed Wavsynth/);
  assert.throws(()=>wavsynthView({kind:'scale'}),/requires a parsed Wavsynth/);
});

test('Wavsynth wavetable labels keep the numeric code separate at the 08/09 boundary',()=>{
  assert.equal(c.wavsynth_6_0_1_shape[8].label,'NOISE');
  assert.equal(c.wavsynth_6_0_1_shape[9].label,'WT-OSC:CRUSH');
  assert.equal(c.wavsynth_6_0_1_shape[69].label,'WT-VOX:VOXSYNTH');
  for(let code=9;code<=69;code++)assert.match(c.wavsynth_6_0_1_shape[code].label,/^WT-(OSC|BNK|HRM|EFX|VOX):/);
});
