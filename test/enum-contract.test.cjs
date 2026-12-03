const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { catalogs, enumValue } = require('../dist/src/values');
const { root } = require('../scripts/source.cjs');
const { load } = require(path.join(root, 'tools/ksy-layout'));
const { targets } = require(path.join(root, 'tools/firmware-targets'));

test('all generated enum catalogs preserve canonical values, labels, and immutability', t => {
  const contexts = new Map();
  const visit = ctx => {
    if (contexts.has(ctx.file)) return;
    contexts.set(ctx.file, ctx);
    ctx.imports.forEach(visit);
  };
  Object.values(targets).forEach(target => visit(load(path.join(root, target.entry))));
  const expectedNames = [];
  let count = 0;
  for (const ctx of contexts.values()) {
    for (const [name, entries] of Object.entries(ctx.data.enums || {})) {
      const catalogName = `${ctx.data.meta.id}_${name}`;
      expectedNames.push(catalogName);
      const catalog = catalogs[catalogName];
      assert.ok(catalog, catalogName);
      assert.deepEqual(Object.keys(catalog).sort(), Object.keys(entries).sort(), catalogName);
      for (const [code, entry] of Object.entries(entries)) {
        const result = enumValue(catalog, Number(code));
        assert.deepEqual(result, {known:true, value:Number(code), id:entry.id, label:entry['-label'] || entry.id}, catalogName);
        assert.ok(Object.isFrozen(result), catalogName);
        assert.equal(Reflect.set(result, 'id', 'changed'), false, catalogName);
        assert.equal(Reflect.set(result, 'label', 'changed'), false, catalogName);
        assert.equal(Reflect.set(result, 'value', -1), false, catalogName);
        count++;
      }
      const unknownCode = Math.max(...Object.keys(entries).map(Number)) + 1;
      const unknown = enumValue(catalog, unknownCode);
      assert.deepEqual(unknown, {known:false, value:unknownCode, id:undefined, label:undefined});
      assert.ok(Object.isFrozen(unknown));
      assert.equal(Reflect.set(unknown, 'known', true), false);
    }
  }
  assert.deepEqual(Object.keys(catalogs).sort(), expectedNames.sort());
  t.diagnostic(`${expectedNames.length} catalogs, ${count} schema enum entries checked`);
});

test('equal numeric codes stay scoped to their catalog', () => {
  const all = Object.values(catalogs);
  let compared = 0;
  for (const a of all) for (const b of all) {
    if (!a[0] || !b[0] || a[0].id === b[0].id) continue;
    const first = enumValue(a, 0);
    const second = enumValue(b, 0);
    assert.equal(first.id, a[0].id);
    assert.equal(second.id, b[0].id);
    assert.notEqual(first.id, second.id);
    assert.equal(first.value, second.value);
    compared++;
  }
  assert.ok(compared > 0);
});


test('FX unset labels match the Table UI without changing other unset fields', () => {
  const fxCatalogs = Object.entries(catalogs).filter(([name, values]) => name.endsWith('_fx_command') && values[255]);
  assert.equal(fxCatalogs.length, 9);
  for (const [name, values] of fxCatalogs) {
    assert.deepEqual(enumValue(values,255),{known:true,value:255,id:'unset',label:'---'},name);
  }
  assert.equal(enumValue(catalogs.modulation_6_0_1_trigger_source,255).label,'--');
  assert.equal(enumValue(catalogs.fm_synth_6_0_1_operator_mod_slot,0).label,'--');
});
