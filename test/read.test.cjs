const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseM8,M8ReadError}=require('../dist/src');
const { root } = require('../scripts/source.cjs');
const { targets, fixtureFiles, schemaVersions } = require(path.join(root, 'tools/firmware-targets'));
const kinds = { '.m8i': 'instrument', '.m8s': 'song', '.m8n': 'scale', '.m8t': 'theme' };
const fixture = (relative) => fs.readFileSync(path.join(root, 'fixtures', relative));
const rejects = (fn, code) => assert.throws(fn, e => e instanceof M8ReadError && e.code === code);
for (const [firmware, target] of Object.entries(targets)) {
  const versions = schemaVersions(target);
  test(`all ${firmware} fixtures dispatch and preserve bytes`, () => {
    for (const file of fixtureFiles(target)) {
      const bytes = fs.readFileSync(file);
      const copy = Buffer.from(bytes);
      const parsed = parseM8(bytes);
      assert.equal(parsed.kind, kinds[path.extname(file)], file);
      assert.equal(parsed.schemaVersion, versions.get(parsed.kind), file);
      assert.ok(parsed.compatibleFirmware.includes(firmware), file);
      assert.deepEqual(Buffer.from(parsed.bytes), copy, file);
      // Typed-array views must honor offsets; parsed bytes must not alias caller storage.
      const padded = Buffer.concat([Buffer.from([1, 2]), bytes, Buffer.from([3])]);
      assert.deepEqual(Buffer.from(parseM8(padded.subarray(2, -1)).bytes), copy);
      bytes.fill(0);
      assert.deepEqual(Buffer.from(parsed.bytes), copy);
    }
  });
}
test('embedded Hypersynth and Scale fields match standalone fixtures', () => {
  for (const suffix of ['A', 'B']) {
    const instrument = parseM8(fixture(`6.6.x/instruments/HYP_EMB_${suffix}.m8i`));
    const song = parseM8(fixture(`6.6.x/songs/HYP_EMB_${suffix}.m8s`));
    assert.equal(instrument.data.instrument.body.shape, suffix === 'A' ? 0 : 11);
    assert.equal(song.data.instruments[127].body.shape, instrument.data.instrument.body.shape);
    assert.deepEqual(song.data.instruments[127].generalSettings.name, instrument.data.instrument.generalSettings.name);
    const scale = parseM8(fixture(`6.6.x/scales/SCALE_${suffix}.m8n`));
    assert.equal(scale.data.tuningOffset, suffix === 'A' ? 0 : 1);
    for (const [prefix, slot] of [['SCALE', 0], ['SCALE_F', 15]]) {
      const embedded = parseM8(fixture(`6.6.x/songs/${prefix}_${suffix}.m8s`)).data.scales[slot];
      assert.equal(embedded.tuningOffset, scale.data.tuningOffset);
      assert.deepEqual(embedded.name, scale.data.name);
    }
  }
});
test('rejects malformed inputs, unsupported versions, trailing bytes', () => {
  const original = fixture('6.6.x/instruments/HYP_EMB_A.m8i');
  for (const length of [0, 7, 12, 14, original.length - 1]) rejects(() => parseM8(original.subarray(0, length)), 'INVALID_FILE');
  for (const [offset, value, code] of [[0, 0, 'INVALID_FILE'], [9, 1, 'INVALID_FILE'], [10, 255, 'UNSUPPORTED_FORMAT'], [11, 0xf6, 'UNSUPPORTED_FORMAT'], [13, 255, 'UNSUPPORTED_FORMAT'], [14, 7, 'INVALID_FILE']]) {
    const bytes = Buffer.from(original); bytes[offset] = value;
    rejects(() => parseM8(bytes), code);
  }
  rejects(() => parseM8(Buffer.concat([original, Buffer.from([0])])), 'TRAILING_BYTES');
});

test('mutating parsed byte fields does not alter retained original bytes', () => {
  const source = fixture('6.6.x/instruments/HYP_EMB_A.m8i');
  const file = parseM8(source);
  file.data.instrument.generalSettings.name.fill(0);
  assert.deepEqual(Buffer.from(file.bytes), source);
});
