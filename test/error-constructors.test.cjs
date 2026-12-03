'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {M8ValidationError,M8ReadError}=require('../dist/src');
const invalid=(fn,field)=>assert.throws(fn,e=>{
 assert.equal(e.constructor,TypeError);
 assert.ok(!(e instanceof M8ValidationError));assert.ok(!(e instanceof M8ReadError));
 assert.ok(e.message.includes(field));return true;
});
const wrongStrings=[undefined,null,0,true,Symbol('value'),1n,[],{},new String('value')];

test('validation error text fields require strings without coercion',()=>{
 for(const value of wrongStrings){
  invalid(()=>new M8ValidationError(value,[],'guidance'),'context');
  invalid(()=>new M8ValidationError('Scale',[],value),'expected');
 }
 const uncoercible={[Symbol.toPrimitive](){assert.fail('must not coerce');}};
 invalid(()=>new M8ValidationError(uncoercible,[],'valid'),'context');
 invalid(()=>new M8ValidationError('Scale',[],uncoercible),'expected');
 const empty=new M8ValidationError('',[],'');assert.equal(empty.context,'');assert.equal(empty.expected,'');
});

test('validation paths require arrays of literal names and nonnegative safe integers',()=>{
 for(const value of [undefined,null,'field',0,{},new Set(['x']),new Uint8Array([0]),{0:'field',length:1}])
  invalid(()=>new M8ValidationError('Scale',value,'valid'),'path');
 for(const value of [null,undefined,{},[],true,Symbol(),1n,-1,0.5,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1])
  invalid(()=>new M8ValidationError('Scale',[value],'valid'),'path');
 invalid(()=>new M8ValidationError('Scale',Array(1),'valid'),'path');
 const path=['', 'a.b', 'rows[3]', 'a"b', 0, Number.MAX_SAFE_INTEGER];
 const e=new M8ValidationError('Song',path,'valid');
 assert.deepEqual(e.path,path);assert.notEqual(e.path,path);assert.ok(Object.isFrozen(e.path));
 path[0]='changed';assert.equal(e.path[0],'');
 assert.throws(()=>e.path.push('changed'),TypeError);
 assert.throws(()=>{e.path=[];},TypeError);
});

test('the path iterator is captured exactly once and the same snapshot is validated and retained',()=>{
 let calls=0,gets=0;
 const path=['ignored'];
 Object.defineProperty(path,Symbol.iterator,{get(){gets++;return function*(){calls++;yield calls===1?'field':{};yield 2;};}});
 const e=new M8ValidationError('Scale',path,'valid');
 assert.equal(gets,1);assert.equal(calls,1);assert.deepEqual(e.path,['field',2]);
 assert.equal(e.message,'Scale.field[2]: expected valid');
 let invalidCalls=0;
 const bad=[];bad[Symbol.iterator]=function*(){yield ++invalidCalls===1?{}:'field';};
 invalid(()=>new M8ValidationError('Scale',bad,'valid'),'path');assert.equal(invalidCalls,1);
});

test('index getters are read once, and array subclasses/cross-realm arrays become ordinary frozen arrays',()=>{
 let reads=0;const path=['field'];Object.defineProperty(path,0,{get(){return ++reads===1?'field':{};}});
 const e=new M8ValidationError('Scale',path,'valid');assert.equal(reads,1);assert.deepEqual(e.path,['field']);
 class Path extends Array {}
 for(const source of [new Path('x',2),vm.runInNewContext('["x", 2]')]){
  const result=new M8ValidationError('Scale',source,'valid');
  assert.equal(Object.getPrototypeOf(result.path),Array.prototype);assert.deepEqual(result.path,['x',2]);
 }
});

test('read errors validate the exact public code catalog and string message',()=>{
 for(const code of ['INVALID_FILE','UNSUPPORTED_FORMAT','AMBIGUOUS_FORMAT','TRAILING_BYTES','WRONG_FILE_KIND']){
  const e=new M8ReadError(code,'');assert.equal(e.code,code);assert.equal(e.message,'');assert.equal(e.name,'M8ReadError');
 }
 for(const code of [...wrongStrings,'BOGUS','invalid_file','INVALID_FILE ', 'constructor','__proto__'])
  invalid(()=>new M8ReadError(code,'message'),'code');
 for(const message of wrongStrings)invalid(()=>new M8ReadError('INVALID_FILE',message),'message');
 const uncoercible={[Symbol.toPrimitive](){assert.fail('must not coerce');}};
 invalid(()=>new M8ReadError(uncoercible,'message'),'code');
 invalid(()=>new M8ReadError('INVALID_FILE',uncoercible),'message');
});

for(const [name,make] of [
 ['M8ValidationError',options=>new M8ValidationError('Scale',['tune'],'420–460',options)],
 ['M8ReadError',options=>new M8ReadError('INVALID_FILE','bad bytes',options)]
]){
 test(`${name} validates options without restricting arbitrary causes`,()=>{
  for(const options of [null,0,'cause',true,Symbol(),1n,[],()=>{}])invalid(()=>make(options),'options');
  for(const options of [undefined,{},Object.create(null)])assert.equal(Object.hasOwn(make(options),'cause'),false);
  for(const cause of [undefined,null,0,'cause',false,Symbol('cause'),1n,{},[],new Error('original')]){
   const e=make({cause});assert.equal(e.cause,cause);assert.equal(Object.hasOwn(e,'cause'),true);
  }
  const original={};const options={cause:original};const e=make(options);options.cause={};assert.equal(e.cause,original);
 });
 test(`${name} retains native inherited-cause and single-getter semantics`,()=>{
  const cause=new Error('original');let reads=0;
  const options=Object.create({get cause(){reads++;return cause;}});
  Object.defineProperty(options,'unused',{get(){assert.fail('unrelated options are ignored');}});
  const e=make(options);assert.equal(e.cause,cause);assert.equal(reads,1);
 });
 test(`${name} propagates caller cause getter exceptions unchanged`,()=>{
  for(const thrown of [new TypeError('caller'),new Error('caller'),Symbol('caller')])
   assert.throws(()=>make({get cause(){throw thrown;}}),e=>e===thrown);
 });
}

test('caller path iterator and index getter exceptions are never reclassified',()=>{
 for(const thrown of [new TypeError('caller'),new Error('caller'),Symbol('caller')]){
  const iterator=[];iterator[Symbol.iterator]=()=>{throw thrown;};
  assert.throws(()=>new M8ValidationError('Scale',iterator,'valid'),e=>e===thrown);
  const getter=['x'];Object.defineProperty(getter,0,{get(){throw thrown;}});
  assert.throws(()=>new M8ValidationError('Scale',getter,'valid'),e=>e===thrown);
 }
});

test('standard error inheritance and nested cause identity remain intact',()=>{
 const read=new M8ReadError('INVALID_FILE','malformed');
 const child=new M8ValidationError('Scale',['tune'],'valid',{cause:read});
 const parent=new M8ValidationError('Song',['scales',0,'tune'],'valid',{cause:child});
 assert.ok(read instanceof Error);assert.ok(child instanceof TypeError);assert.ok(parent instanceof Error);
 assert.equal(parent.code,'INVALID_VALUE');assert.equal(parent.name,'M8ValidationError');
 assert.equal(parent.cause,child);assert.equal(parent.cause.cause,read);
 assert.equal(parent.expected,'valid');assert.equal(typeof parent.stack,'string');
});
