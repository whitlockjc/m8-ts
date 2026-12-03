const {noneView}=require('../dist/src/none');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const bytesFor=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${name}.m8i`));
for(const range of ['6.5.x','6.6.x'])test(`None ${range} preserves uninterpreted body`,()=>{
 const bytes=bytesFor('NONE_DEFAULT',range),file=parseM8(bytes),v=noneView(file);
 assert.equal(v.type,'none');assert.equal(v.name,'NONE_DEFAULT');
 assert.equal(v.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
 assert.equal(file.data.instrument.generalSettings.transpose,1);
 for(const field of ['transpose','tableTick','table','parameters','filter','amplifier','mixer','modulators','eqIndex'])assert.equal(field in v,false);
 assert.equal(v.raw,file.data.instrument);assert.equal(v.raw.body.unknown.length,200);
 assert.deepEqual(Buffer.from(v.raw.body.unknown),bytes.subarray(0x1d,0xe5));
 assert.deepEqual(Buffer.from(file.bytes),bytes);
 assert.equal(file.data.table.rows.length,16);
});
test('None rejects other instruments and file kinds',()=>{
 assert.throws(()=>noneView(parseM8(bytesFor('MID_DEFAULT'))),/requires a parsed None/);
 assert.throws(()=>noneView({kind:'scale'}),/requires a parsed None/);
});
