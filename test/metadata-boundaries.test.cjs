'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bridges=require('../dist/src/models');
const theme=()=>api.readTheme(fs.readFileSync(`${root}/fixtures/6.5.x/themes/DEFAULT.m8t`));
function failure(fn,path,context='Theme') {
 assert.throws(fn,e=>{assert.ok(e instanceof api.M8ValidationError);assert.equal(e.context,context);assert.deepEqual(e.path,path);return true;});
}
test('metadata rejects extra fields, mismatched kinds, sparse lists and unsupported claims',()=>{
 const source=theme(),create=options=>bridges.themeFromValues(source,options);
 for(const extra of ['extra','with.dot','source[0]',Symbol('extra')]){
  failure(()=>create({[extra]:true}),['metadata',String(extra)]);
  failure(()=>create({source:{bytes:new Uint8Array(),[extra]:true}}),['metadata','source',String(extra)]);
 }
 const hidden={};Object.defineProperty(hidden,'extra',{value:1});failure(()=>create(hidden),['metadata','extra']);
 failure(()=>create({kind:'song'}),['metadata','kind']);
 for(const schemaVersion of ['not-a-version','6.5.x','6.5.0','1.0.2C',null,0]) failure(()=>create({schemaVersion}),['metadata','schemaVersion']);
 for(const compatibleFirmware of [null,{},'6.5.x'])failure(()=>create({compatibleFirmware}),['metadata','compatibleFirmware']);
 failure(()=>create({compatibleFirmware:Array(1)}),['metadata','compatibleFirmware',0]);
 failure(()=>create({compatibleFirmware:['6.5.x','6.5.x']}),['metadata','compatibleFirmware',1]);
 failure(()=>create({compatibleFirmware:['6.7.x']}),['metadata','compatibleFirmware',0]);
 const extra=['6.5.x'];extra.other=true;failure(()=>create({compatibleFirmware:extra}),['metadata','compatibleFirmware','other']);
 for(const source of [null,[],true,0])failure(()=>create({source}),['metadata','source']);
 failure(()=>create({source:{}}),['metadata','source','bytes']);
});
test('metadata uses registered kind/version pairs and retains explicit compatible subsets',()=>{
 const source=theme(),copy=bridges.themeFromValues(source,{schemaVersion:'1.0.2'});
 assert.deepEqual(copy.metadata.compatibleFirmware,['6.5.x','6.6.x']);
 assert.deepEqual(bridges.themeFromValues(source,{schemaVersion:'1.0.2',compatibleFirmware:['6.6.x']}).metadata.compatibleFirmware,['6.6.x']);
 assert.deepEqual(bridges.themeFromValues(source,{compatibleFirmware:[]}).metadata.compatibleFirmware,[]);
 assert.equal(bridges.themeFromValues(source,{compatibleFirmware:['6.5.x']}).metadata.schemaVersion,undefined);
 assert.deepEqual(bridges.themeFromValues(source,source.metadata).metadata,source.metadata);
 assert.notEqual(bridges.themeFromValues(source,source.metadata).metadata,source.metadata);
});
test('metadata captures getters and array elements once, then owns their values independently',()=>{
 const counts={};const once=(key,first,second)=>()=>{counts[key]=(counts[key]||0)+1;return counts[key]===1?first:second};
 const bytes=new Uint8Array([1,2,3]),firmware=[];
 Object.defineProperty(firmware,0,{enumerable:true,configurable:true,get:once('target','6.5.x','garbage')});
 const source={get bytes(){return onceBytes();}},onceBytes=once('bytes',bytes,[]);
 const options={};for(const [key,first,second] of [['kind','theme','song'],['schemaVersion','1.0.2','garbage'],['compatibleFirmware',firmware,[]],['source',source,null]])Object.defineProperty(options,key,{enumerable:true,get:once(key,first,second)});
 const value=bridges.themeFromValues(theme(),options);bytes.fill(9);
 assert.deepEqual(counts,{kind:1,schemaVersion:1,compatibleFirmware:1,target:1,source:1,bytes:1});
 assert.deepEqual([...value.metadata.source.bytes],[1,2,3]);assert.deepEqual(value.metadata.compatibleFirmware,['6.5.x']);
 const first=value.metadata.source.bytes;first.fill(0);assert.deepEqual([...value.metadata.source.bytes],[1,2,3]);
 assert.ok(Object.isFrozen(value.metadata));assert.ok(Object.isFrozen(value.metadata.source));assert.ok(Object.isFrozen(value.metadata.compatibleFirmware));
});
test('metadata uses the same byte identity rules as readers and never coerces lookalikes',()=>{
 const base=theme();
 const padded=Buffer.from([9,1,2,8]);
 for(const bytes of [padded.subarray(1,3),new Uint8Array([1,2]),vm.runInNewContext('new Uint8Array([1,2])')]){
  const copy=bridges.themeFromValues(base,{source:{bytes}});bytes.fill(0);assert.deepEqual([...copy.metadata.source.bytes],[1,2]);
 }
 const wrong=[[],new Uint16Array([1]),Object.create(Uint8Array.prototype),new Proxy(new Uint8Array([1]),{}),Object.defineProperty(new Uint16Array([1]),Symbol.toStringTag,{value:'Uint8Array'})];
 for(const bytes of wrong)failure(()=>bridges.themeFromValues(base,{source:{bytes}}),['metadata','source','bytes']);
 const bytes=new Uint8Array(2);structuredClone(bytes.buffer,{transfer:[bytes.buffer]});
 assert.throws(()=>bridges.themeFromValues(base,{source:{bytes}}),e=>e instanceof api.M8ValidationError&&e.cause instanceof TypeError&&e.path.join('.')==='metadata.source.bytes');
});
test('caller getter exceptions preserve their identity',()=>{
 const original=new TypeError('caller getter');
 assert.throws(()=>bridges.themeFromValues(theme(),{source:{get bytes(){throw original}}}),e=>e===original);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Song metadata is captured once and rejects incompatible targets`,()=>{
 const original=api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`));
 let reads=0;const copy=bridges.songFromValues(original,{get schemaVersion(){reads++;return reads===1?original.metadata.schemaVersion:'bad'},source:original.metadata.source});
 assert.equal(reads,1);assert.deepEqual(copy.metadata.compatibleFirmware,[range]);assert.deepEqual(copy.clone().metadata,copy.metadata);
 const incompatible=range==='6.5.x'?'6.6.x':'6.5.x';
 failure(()=>bridges.songFromValues(original,{schemaVersion:original.metadata.schemaVersion,compatibleFirmware:[incompatible]}),['metadata','compatibleFirmware',0],'Song');
});
test('Scale and instrument hydration retain provenance through independent clones',()=>{
 const original=api.readScale(fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`));
 const bytes=vm.runInNewContext('new Uint8Array([1,2])');
 const copy=bridges.scaleFromValues(bridges.scaleStateOf(original),{schemaVersion:'4.0.1',source:{bytes}});bytes.fill(0);
 assert.deepEqual([...copy.clone().metadata.source.bytes],[1,2]);assert.deepEqual(copy.metadata.compatibleFirmware,['6.5.x','6.6.x']);
 const instrument=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/SAM_DEFAULT.m8i`));
 let reads=0;
 const instCopy=bridges.instrumentFromValues(instrument,{schemaVersion:'6.0.2',source:{get bytes(){reads++;return vm.runInNewContext('new Uint8Array([3,4])')}}});
 assert.equal(reads,1);assert.deepEqual([...instCopy.clone().metadata.source.bytes],[3,4]);assert.deepEqual(Object.keys(instCopy.metadata).sort(),['schemaVersion','source']);
 failure(()=>bridges.instrumentFromValues(instrument,{schemaVersion:'6.6.2'}),['metadata','schemaVersion'],'Instrument');
 failure(()=>bridges.instrumentFromValues(instrument,{kind:'instrument'}),['metadata','kind'],'Instrument');
});
test('display width failures use structured validation errors with their native cause',()=>{
 for(const method of ['hex','decimal']){
  assert.throws(()=>api.display[method](1,Number.MAX_SAFE_INTEGER),e=>{
   assert.ok(e instanceof api.M8ValidationError);assert.equal(e.context,`display.${method}`);assert.deepEqual(e.path,['width']);assert.ok(e.cause instanceof RangeError);return true;
  });
  assert.equal(api.display[method](1,32),'0'.repeat(31)+'1');
 }
 assert.equal(api.display.hex(0x1234,1),'1234');assert.equal(api.display.decimal(1234,1),'1234');
});
