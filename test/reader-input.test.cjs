'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const readers=['parseM8','readM8','readSong','readInstrument','readScale','readTheme'];
for(const name of readers)test(`${name} rejects wrong argument types without coercion`,()=>{
 let coerced=false;
 const wrong=[undefined,null,false,true,0,12,1n,'bytes',Symbol('bytes'),[],[0,1],{},new ArrayBuffer(16),new DataView(new ArrayBuffer(16)),new Int8Array(16),new Uint8ClampedArray(16),new Uint16Array(16),new Float32Array(16),Object.create(Uint8Array.prototype),new Proxy(new Uint8Array(),{}),{length:1,0:0}, {[Symbol.iterator](){coerced=true;throw Error('unexpected iteration')}}, {valueOf(){coerced=true;throw Error('unexpected coercion')}}];
 // Changing the prototype or visible tag cannot change the underlying byte type.
 wrong.push(Object.setPrototypeOf(new Uint16Array(2),Uint8Array.prototype));
 wrong.push(Object.defineProperty(new Uint16Array(2),Symbol.toStringTag,{value:'Uint8Array'}));
 for(const value of wrong)assert.throws(()=>api[name](value),e=>e instanceof api.M8ValidationError && e.code==='INVALID_VALUE' && diagnosticLocation(e)===`${name}.input` && e.expected.includes('Uint8Array'));
 assert.equal(coerced,false);
});
for(const name of readers)test(`${name} reports malformed byte content as a read error with cause`,()=>{
 for(const value of [new Uint8Array(),new Uint8Array(16),Buffer.from([1,2,3])]){
  const before=Buffer.from(value);
  assert.throws(()=>api[name](value),e=>e instanceof api.M8ReadError && e.code==='INVALID_FILE' && e.cause!==undefined);
  assert.deepEqual(Buffer.from(value),before);
 }
 const detached=new Uint8Array(16);structuredClone(detached.buffer,{transfer:[detached.buffer]});
 assert.throws(()=>api[name](detached),e=>e instanceof api.M8ReadError && e.code==='INVALID_FILE' && e.cause instanceof TypeError);
});
const files={song:'songs/DEFAULT.m8s',instrument:'instruments/SAM_DEFAULT.m8i',scale:'scales/CHROMATIC_DEFAULT.m8n',theme:'themes/DEFAULT.m8t'};
for(const range of ['6.5.x','6.6.x'])for(const [kind,path] of Object.entries(files))test(`${range} ${kind} readers accept real byte views and retain independent bytes`,()=>{
 const fixture=fs.readFileSync(`${root}/fixtures/${range}/${range==='6.6.x'&&kind==='scale'?'scales/CHROMATIC.m8n':path}`);
 const typed='read'+kind[0].toUpperCase()+kind.slice(1);
 for(const name of ['parseM8','readM8',typed])for(const format of ['buffer','uint8','realm']){
  const padded=Buffer.concat([Buffer.from([99,98]),fixture,Buffer.from([97])]);
  const view=format==='buffer'?padded.subarray(2,-1):format==='uint8'?new Uint8Array(padded.buffer,padded.byteOffset+2,fixture.length):vm.runInNewContext('new Uint8Array(bytes)',{bytes:[...fixture]});
  const value=api[name](view),source=name==='parseM8'?value.bytes:value.metadata.source.bytes,before=Buffer.from(source);
  view.fill(0);assert.deepEqual(Buffer.from(name==='parseM8'?value.bytes:value.metadata.source.bytes),before);
  if(name==='parseM8')assert.equal(value.kind,kind);else assert.ok(value instanceof api[{song:'Song',instrument:'Instrument',scale:'Scale',theme:'Theme'}[kind]]);
 }
});
test('plain arrays are rejected even when they contain a complete valid file',()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/6.5.x/themes/DEFAULT.m8t`);
 for(const name of ['parseM8','readM8','readTheme'])assert.throws(()=>api[name]([...bytes]),api.M8ValidationError);
 assert.throws(()=>api.readSong(bytes),e=>e instanceof api.M8ReadError&&e.code==='WRONG_FILE_KIND');
});
