'use strict';
const {fxs, fxInputs} = require('./named-fx-helpers.cjs');
const {samplerView}=require('../dist/src/sampler');
const {hypersynthView}=require('../dist/src/hypersynth');
const {wavsynthView}=require('../dist/src/wavsynth');
const {macrosynthView}=require('../dist/src/macrosynth');
const {fmSynthView}=require('../dist/src/fm-synth');
const {externalView}=require('../dist/src/external');
const {midiOutView}=require('../dist/src/midi-out');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const {parseM8}=require('../dist/src');
const {createInstrumentTable}=require('../dist/src/table');
const {load}=require(path.join(root,'tools/ksy-layout'));
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
const known=(value,id,label)=>({known:true,value,id,label});

test('SAM_TABLE readable rows agree with the recorded fixture values and labels',()=>{
  const bytes=bytesFor('SAM_TABLE'), file=parseM8(bytes), v=samplerView(file);
  const labels=['VOL PIT FIN','PLY STA LOP','LEN DEG FLT','CUT RES AMP','LIM PAN SLI','ERR DRY SMX','SDL SRV ---'];
  assert.equal(v.table.rows.length,16);
  for(const [i,row] of v.table.rows.entries()) {
    assert.equal(row.transpose,255-i); assert.equal(row.volume,127-i);
    assert.equal(fxs(row).length,3);
    for(const [j,fx] of fxs(row).entries()) {
      const offset=0xe5+i*8+2+j*2;
      assert.equal(fx.command.value,bytes[offset]); assert.equal(typeof fx.value === 'number' ? fx.value : fx.value.value,bytes[offset+1]);
      assert.equal(fx.command.label,i<7?labels[i].split(' ')[j]:'---');
      assert.ok(Object.isFrozen(fx.command));
    }
  }
  assert.deepEqual(fxs(v.table.rows[1])[0].command,known(0x83,'play','PLY'));
  assert.deepEqual(fxs(v.table.rows[6])[2].command,known(255,'unset','---'));
  assert.deepEqual(Buffer.from(file.bytes),bytes);
  fxs(file.data.table.rows[0])[0].value=200;
  assert.equal(fxs(v.table.rows[0])[0].value,1);
});

test('table defaults and supported file versions retain unset volumes and raw arguments',()=>{
  for(const range of ['6.5.x','6.6.x']) {
    const bytes=bytesFor('SAM_DEFAULT',range); bytes[0xe8]=0xab;
    const v=samplerView(parseM8(bytes));
    assert.equal(v.table.rows[0].volume,null);
    assert.equal(v.table.rows[0].transpose,0);
    assert.deepEqual(fxs(v.table.rows[0])[0],{command:known(255,'unset','---'),value:0xab});
  }
});

test('all command bytes resolve only against the saved owner and shared catalogs',()=>{
  const shared=load(path.join(root,'schemas/file-versions/6.5.0/song/sequencing.ksy')).data;
  for(const [type,fixture,view] of [['midi_out','MID_DEFAULT',midiOutView],['external','EXT_DEFAULT',externalView],['fm_synth','FM_DEFAULT',fmSynthView],['macrosynth','MAC_DEFAULT',macrosynthView],['wavsynth','WAV_DEFAULT',wavsynthView],['sampler','SAM_DEFAULT',samplerView],['hypersynth','HYP_DEFAULT',hypersynthView]]) {
    const instrument=load(path.join(root,`schemas/file-versions/6.0.1/instrument/${type}.ksy`)).data.enums.fx_command;
    for(let code=0;code<256;code++) {
      if(code>=0x92&&code<=0xa5)continue;
      const bytes=bytesFor(fixture); bytes[0xe7]=code;
      const command=fxs(view(parseM8(bytes)).table.rows[0])[0].command;
      const entry=instrument[code]||shared.enums.fx_command[code];
      assert.deepEqual(command,entry?known(code,entry.id,entry['-label']||entry.id):{known:false,value:code,id:undefined,label:undefined});
    }
  }
});

test('every modulation FX position uses its owning slot type and schema metadata',()=>{
  const schema=load(path.join(root,'schemas/file-versions/6.5.0/song/sequencing.ksy')).data;
  const meta=schema.meta['-fx-instrument-mods'];
  const types=['ahd_env','adsr_env','drum_env','lfo','trig_env','tracking'];
  for(const [typeIndex,type] of types.entries())for(let slot=0;slot<4;slot++)for(let parameter=0;parameter<5;parameter++) {
    const bytes=bytesFor('SAM_DEFAULT');
    bytes[0x4d+slot*6]=typeIndex<<4;
    const code=meta.base+slot*5+parameter; bytes[0xe7]=code;
    const command=fxs(samplerView(parseM8(bytes)).table.rows[0])[0].command;
    assert.deepEqual(command,known(code,schema.enums.instrument_mod_fx_command[code].id,`${meta.prefixes[type][parameter]}${slot+1}`));
  }
});

test('shared commands and unresolved modulation context do not borrow unrelated labels',()=>{
  const file=parseM8(bytesFor('SAM_DEFAULT'));
  const table={rows:[{transpose:0,volume:255,fx:[{command:0x43,value:2},{command:0x92,value:255},{command:0x7f,value:1}]}]};
  const view=createInstrumentTable(table,{type:'sampler',schemaVersion:file.schemaVersion},[]);
  assert.deepEqual(fxs(view.rows[0])[0].command,known(0x43,'instrument','INS'));
  for(const i of [1,2])assert.equal(fxs(view.rows[0])[i].command.known,false);
  assert.equal(fxs(view.rows[0])[1].value,255);
});
