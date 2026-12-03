const {hypersynthView}=require('../dist/src/hypersynth');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseM8}=require('../dist/src');
const { createModulator } = require('../dist/src/modulation');
const { root } = require('../scripts/source.cjs');
const { targets, fixtureFiles } = require(path.join(root, 'tools/firmware-targets'));
const { load } = require(path.join(root, 'tools/ksy-layout'));
const names = ['wavsynth','macrosynth','sampler','midi_out','fm_synth','hypersynth','external'];
const fixtures = Object.values(targets).flatMap(target => fixtureFiles(target)).filter(f => f.endsWith('.m8i'));

test('every Instrument fixture resolves modulation in its owning context', () => {
  const seen = new Set();
  for (const filename of fixtures) {
    const file = parseM8(fs.readFileSync(filename));
    const raw = file.data.instrument;
    if (raw.generalSettings.type === 255) {
      continue;
    }
    const name = names[raw.generalSettings.type];
    const owner = Object.freeze({type:name, schemaVersion:file.schemaVersion});
    const modulators = raw.body.modulators.map(slot=>createModulator(slot, owner));
    seen.add(name);
    const catalog = load(path.join(root,`schemas/file-versions/6.0.1/instrument/${name}.ksy`)).data.enums.destination;
    for (const [index, m] of modulators.entries()) {
      const code=raw.body.modulators[index].destination;
      const expected=catalog[code];
      assert.deepEqual(m.destination, expected ? {known:true,id:expected.id,label:expected['-label'],value:code} : {known:false,id:undefined,label:undefined,value:code});
      assert.ok(Object.isFrozen(m.destination));
    }
  }
  assert.deepEqual([...seen].sort(),names.slice().sort());
});

test('all destination nibbles use the owning instrument catalog, including collisions', () => {
  const codeThree = ['size','timbre','loop_start','cc_c','mod_1','shift','resonance'];
  for (const [type,name] of names.entries()) {
    const source=fixtures.map(f=>fs.readFileSync(f)).find(b=>parseM8(b).data.instrument.generalSettings.type===type);
    assert.ok(source, name);
    const catalog=load(path.join(root,`schemas/file-versions/6.0.1/instrument/${name}.ksy`)).data.enums.destination;
    for (let code=0;code<16;code++) {
      const bytes=Buffer.from(source);
      // Synthetic single-nibble edit in the first six-byte modulation slot.
      bytes[0x4d]=(bytes[0x4d]&0xf0)|code;
      const file=parseM8(bytes);
      const result=createModulator(file.data.instrument.body.modulators[0], {type:name,schemaVersion:file.schemaVersion}).destination;
      const expected=catalog[code];
      assert.equal(result.value,code);
      assert.equal(result.known,!!expected);
      assert.equal(result.id,expected?.id);
      assert.equal(result.label,expected?.['-label']);
      if(code===3) assert.equal(result.id,codeThree[type]);
      assert.deepEqual(Buffer.from(file.bytes),bytes);
    }
  }
});

test('Instrument construction exposes modulators and keeps whole-file helper private', () => {
  const api=require('../dist/src');
  assert.equal('modulationView' in api,false);
  assert.equal('createModulator' in api,false);
  const file=parseM8(fs.readFileSync(path.join(root,'fixtures/6.6.x/instruments/HYP_EMB_B.m8i')));
  const instrument=hypersynthView(file);
  assert.equal(instrument.modulators.length,4);
  const slot=file.data.instrument.body.modulators[0];
  const owner={type:instrument.type,schemaVersion:instrument.schemaVersion};
  assert.deepEqual(instrument.modulators[0],createModulator(slot,owner));
  assert.throws(()=>createModulator(slot,{...owner,type:'none'}),/Unsupported owning instrument type/);
  assert.throws(()=>createModulator(slot,{...owner,schemaVersion:'9.9.9'}),/Unsupported owning instrument format/);
});

test('construction needs only a parsed slot and context, with no parent/file access', () => {
  const slot = {modulationType:3,destination:3,amount:255,params:{oscillator:0,trigger:0,frequency:16,unknown:255}};
  const before=JSON.stringify(slot);
  const h=createModulator(slot,Object.freeze({type:'hypersynth',schemaVersion:'6.0.2'}));
  const s=createModulator(slot,Object.freeze({type:'sampler',schemaVersion:'6.0.1'}));
  assert.equal(h.destination.id,'shift');
  assert.equal(s.destination.id,'loop_start');
  assert.equal(JSON.stringify(slot),before);
  assert.equal(h.type,'lfo');
  assert.equal(h.parameters.oscillator.id,'triangle');
});
