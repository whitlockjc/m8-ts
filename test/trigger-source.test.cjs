const {samplerView}=require('../dist/src/sampler');
const {hypersynthView}=require('../dist/src/hypersynth');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseM8}=require('../dist/src');
const { root } = require('../scripts/source.cjs');
const fixture = name => fs.readFileSync(path.join(root, 'fixtures/6.5.x/instruments', name));

test('trigger sources retain the shared enum contract across the entire byte domain', () => {
  const original = fixture('SAM_MODS_A.m8i');
  for (let value=0; value<256; value++) {
    const bytes=Buffer.from(original); bytes[0x58]=value;
    const file=parseM8(bytes), source=samplerView(file).modulators[1].parameters.source;
    const expected=value<128 ? {id:`instrument_${value.toString(16).padStart(2,'0')}`,label:value.toString(16).padStart(2,'0').toUpperCase()}
      : value<136 ? {id:`track_${value-127}`,label:`TRACK ${value-127}`}
      : value===255 ? {id:'unset',label:'--'} : undefined;
    assert.deepEqual(source,value===255?null:{known:!!expected,value,id:expected?.id,label:expected?.label});
    assert.equal(Object.isFrozen(source),true);
    if(source!==null)assert.equal(Reflect.set(source,'value',0),false);
    assert.equal(file.data.instrument.body.modulators[1].params.source,value);
    assert.deepEqual(Buffer.from(file.bytes),bytes);
  }
});

test('existing Sampler and Hypersynth fixtures expose TRACK 8 from their owning adapters', () => {
  for (const [name,view] of [['SAM_MODS_A.m8i',samplerView],['HYP_MODS_A.m8i',hypersynthView]]) {
    const mod=view(parseM8(fixture(name))).modulators[1];
    assert.equal(mod.type,'trig_env');
    assert.deepEqual(mod.parameters.source,{known:true,id:'track_8',label:'TRACK 8',value:135});
  }
});
