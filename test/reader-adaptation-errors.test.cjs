'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
// Offsets already verified by the Scale tuning and Song settings regressions.
// Synthetic copies test IEEE-754 encodings; these are not new firmware evidence.
const fixtures=range=>[
 {kind:'scale',file:`scales/${range==='6.5.x'?'CHROMATIC_DEFAULT':'CHROMATIC'}.m8n`,offset:0x38,read:'readScale',value:p=>p.data.tuningOffset},
 {kind:'song',file:'songs/DEFAULT.m8s',offset:0x8f,read:'readSong',value:p=>p.data.projectSettings.tempo},
 {kind:'song',file:'songs/DEFAULT.m8s',offset:0x1aaa8,read:'readSong',value:p=>p.data.scales[0].tuningOffset},
];
for(const range of ['6.5.x','6.6.x'])for(const f of fixtures(range))test(`${range} ${f.kind} float at ${f.offset} distinguishes parsing from domain adaptation`,()=>{
 const original=fs.readFileSync(`${root}/fixtures/${range}/${f.file}`);
 for(const [bits,value] of [[0x7fc01234,NaN],[0x7f800000,Infinity],[0xff800000,-Infinity]]){
  const bytes=Buffer.from(original);bytes.writeUInt32LE(bits,f.offset);const before=Buffer.from(bytes);
  const parsed=api.parseM8(bytes);assert.ok(Object.is(f.value(parsed),value));assert.deepEqual(Buffer.from(parsed.bytes),before);
  for(const read of [f.read,'readM8']) assert.throws(()=>api[read](bytes),e=>{
   assert.ok(e instanceof api.M8ReadError);assert.equal(e.code,'INVALID_FILE');
   assert.ok(e.cause instanceof api.M8ValidationError);assert.equal(e.cause.code,'INVALID_VALUE');
   assert.ok(Array.isArray(e.cause.path));assert.ok(e.cause.expected.length>0);return true;
  });
  assert.throws(()=>api.readTheme(bytes),e=>e instanceof api.M8ReadError&&e.code==='WRONG_FILE_KIND');
  assert.deepEqual(bytes,before);
 }
});
test('native adapter failures propagate by identity instead of being mislabeled as file failures',t=>{
 const adapter=require('../dist/src/scale');
 const bytes=fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`);
 for(const failure of [new Error('internal invariant'),new TypeError('internal shape'),new RangeError('internal range')]){
  const stub=t.mock.method(adapter,'scaleView',()=>{throw failure});
  for(const read of ['readScale','readM8'])assert.throws(()=>api[read](bytes),e=>e===failure);
  stub.mock.restore();
 }
});
test('adapter wrapping preserves the original validation error and its nested cause',t=>{
 const original=new api.M8ValidationError('Scale',['tune'],'a finite value',{cause:new Error('underlying')});
 t.mock.method(require('../dist/src/scale'),'scaleView',()=>{throw original});
 const bytes=fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`);
 assert.throws(()=>api.readScale(bytes),e=>e instanceof api.M8ReadError&&e.cause===original&&e.cause.cause===original.cause);
});
