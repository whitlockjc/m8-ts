const {hypersynthView}=require('../dist/src/hypersynth');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseM8}=require('../dist/src');
const { root } = require('../scripts/source.cjs');
const { targets, fixtureFiles } = require(path.join(root, 'tools/firmware-targets'));
const known = (value, id, label) => ({ known: true, value, id, label });
const unknown = value => ({ known: false, value, id: undefined, label: undefined });
const bytesFor = suffix => fs.readFileSync(path.join(root, `fixtures/6.6.x/instruments/HYP_EMB_${suffix}.m8i`));
for (const suffix of ['A', 'B']) {
  test(`Hypersynth ${suffix} agrees with main-page and unchanged modulation captures`, () => {
    const bytes = bytesFor(suffix), file = parseM8(bytes), view = hypersynthView(file);
    assert.equal(view.name, `HYP_EMB_${suffix}`);
    assert.equal(view.type, 'hypersynth');
    assert.equal(view.transpose, true);
    assert.equal(view.tableTick, 1);
    assert.equal(view.eqIndex, null);
    assert.deepEqual(view.parameters.shape, suffix === 'A' ? known(0, 'saw', 'SAW') : known(11, 'sine_organ', 'SINE ORGAN'));
    assert.equal(view.parameters.shape.label, suffix === 'A' ? 'SAW' : 'SINE ORGAN');
    assert.deepEqual([view.parameters.shift, view.parameters.swarm, view.parameters.width, view.parameters.subosc, view.parameters.scaleIndex], [128, 0, 0, 128, 0]);
    assert.deepEqual(view.parameters.currentChord, {index: 0, intervals: [0,0,0,0,0,0]});
    assert.equal(view.parameters.chords.length, 16);
    assert.deepEqual(view.parameters.chords[0].intervals, view.parameters.currentChord.intervals);
    assert.deepEqual(view.filter, {type: known(0, 'off', 'OFF'), cutoff: 255, resonance: 0});
    assert.deepEqual(view.amplifier, {amount: 0, limit: known(0, 'clip', 'CLIP'), pan: 128});
    assert.deepEqual(view.mixer, {dry: 192, modFx: 0, delay: 0, reverb: 0});
    const ahd = {type:'ahd_env',destination:known(0,'off','OFF'),amount:255,parameters:{attack:0,hold:0,decay:128}};
    const lfo = {type:'lfo',destination:known(0,'off','OFF'),amount:255,parameters:{oscillator:known(0,'triangle','TRI'),trigger:known(0,'free','FREE'),frequency:16}};
    assert.deepEqual(view.modulators, [ahd,ahd,lfo,lfo]);
    assert.strictEqual(view.raw, file.data.instrument);
    assert.equal(view.table.rows.length, file.data.table.rows.length);
    assert.equal(view.raw.body.modulators[0].params.unknown, 255);
    assert.deepEqual(Buffer.from(file.bytes), bytes);
    assert.equal('scaleName' in view.parameters, false);
    assert.equal('slot' in view, false);
  });
}
test('all committed Hypersynth fixtures project, including older format without Shape', () => {
  let count = 0, old = 0;
  for (const target of Object.values(targets)) for (const filename of fixtureFiles(target)) {
    const file = parseM8(fs.readFileSync(filename));
    if (file.kind !== 'instrument' || file.data.instrument.generalSettings.type !== 5) continue;
    const v = hypersynthView(file); count++;
    if (file.schemaVersion === '6.0.1') { assert.equal(v.parameters.shape, undefined); old++; }
    assert.equal(v.modulators.length, 4);
  }
  assert.ok(count >= 4 && old > 0);
});
test('unknown values remain explicit and do not overwrite original bytes', () => {
  const bytes = bytesFor('A');
  bytes[0x39] = 0xfe; // Shape
  bytes[0x0f] = 0xff; // first name byte
  bytes[0x1b] = 2; // transpose
  const file = parseM8(bytes), view = hypersynthView(file);
  assert.deepEqual(view.parameters.shape, unknown(254));
  assert.deepEqual(view.transpose, {kind:'unknown',value:2});
  assert.equal(view.name, null);
  assert.equal(view.parameters.shape.label, undefined);
  assert.deepEqual(Buffer.from(file.bytes), bytes);
});
test('synthetic modulation payloads cover all schema variants, not new device semantics', () => {
  const expected = [
    ['ahd_env', {attack:1,hold:2,decay:3}],
    ['adsr_env', {attack:1,decay:2,sustain:3,release:4}],
    ['drum_env', {peak:1,body:2,decay:3}],
    ['lfo', {oscillator:known(1,'sine','SIN'),trigger:known(2,'hold','HOLD'),frequency:3}],
    ['trig_env', {attack:1,hold:2,decay:3,source:known(4,'instrument_04','04')}],
    ['tracking', {source:known(1,'velocity','VELOCITY'),lowestValue:2,highestValue:3}],
  ];
  for (let type=0; type<6; type++) {
    const bytes=bytesFor('B');
    bytes.set([(type<<4)|1, 127, 1,2,3,4], 0x4d);
    const m=hypersynthView(parseM8(bytes)).modulators[0];
    assert.deepEqual(m, {type:expected[type][0],destination:known(1,'volume','VOLUME'),amount:127,parameters:expected[type][1]});
  }
  const bytes=bytesFor('B'); bytes.set([0x3f,255,254,254,16,255],0x4d);
  const m=hypersynthView(parseM8(bytes)).modulators[0];
  assert.deepEqual(m.destination,unknown(15));
  assert.deepEqual(m.parameters.oscillator,unknown(254));
  assert.deepEqual(m.parameters.trigger,unknown(254));
});
test('rejects other instruments instead of miscasting their settings', () => {
  const bytes=bytesFor('A');bytes[14]=0;
  assert.throws(()=>hypersynthView(parseM8(bytes)), /requires a parsed Hypersynth/);
});

test('unrecognized common settings are not mistaken for known choices', () => {
  const bytes=bytesFor('A');
  bytes[0x2c]=8; // Wavsynth-only filter code, not a Hypersynth filter
  bytes[0x30]=254; // limiter
  bytes[0x4c]=254; // EQ
  const v=hypersynthView(parseM8(bytes));
  assert.deepEqual(v.filter.type,unknown(8));
  assert.deepEqual(v.amplifier.limit,unknown(254));
  assert.equal(v.eqIndex,254);
});

test('enum objects are immutable snapshots with independent schema-derived metadata', () => {
  const file=parseM8(bytesFor('B')), view=hypersynthView(file);
  const enums=[view.parameters.shape,view.filter.type,view.amplifier.limit,
    ...view.modulators.flatMap(m=>[m.destination, ...(m.type==='lfo' ? [m.parameters.oscillator,m.parameters.trigger] : [])])];
  for (const e of enums) {
    assert.equal(Object.isFrozen(e),true);
    assert.equal(Reflect.set(e,'label','WRONG'),false);
    assert.equal(Reflect.set(e,'value',999),false);
  }
  assert.equal(view.parameters.shape.label,'SINE ORGAN');
  file.data.instrument.body.shape=0;
  assert.equal(view.parameters.shape.value,11);
  const bytes=bytesFor('B');bytes[0x39]=254;
  const unrecognized=hypersynthView(parseM8(bytes)).parameters.shape;
  assert.equal(Object.isFrozen(unrecognized),true);
  assert.equal(unrecognized.known,false);
  assert.equal(unrecognized.id,undefined);
  assert.equal(unrecognized.label,undefined);
  assert.equal(unrecognized.value,254);
});
