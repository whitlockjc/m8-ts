'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../dist/src'),{parseJSONText}=require('../dist/src/json-text');
function failure(fn){try{fn()}catch(error){return error}assert.fail('Expected rejection')}
const duplicateDocuments=[
 '{"a":1,"a":1}',
 String.raw`{"a":1,"\u0061":2}`,
 String.raw`{"outer":[{"a\\b":1,"a\u005cb":2}]}`,
 String.raw`{"outer":{"a\"b":1,"a\u0022b":2}}`,
 String.raw`{"😀":1,"\uD83D\uDE00":2}`,
 '{"__proto__":1,"__proto__":2}',
 '{"constructor":1,"constructor":2}',
 '{"":1,"":2}',
 '{"kind":"scale","kind":"song"}'
];
for(const kind of ['Scale','Theme','Instrument','Song']) {
 const readers=[api[`read${kind}`],api.readM8];
 test(`${kind} JSON rejects decoded duplicate keys through typed and generic readers`,()=>{
  for(const text of duplicateDocuments)for(const read of readers){
   const error=failure(()=>read(text,{format:'json'}));
   assert.ok(error instanceof api.M8ReadError);assert.equal(error.code,'INVALID_FILE');
   assert.ok(error.cause instanceof SyntaxError);assert.match(error.cause.message,/Duplicate JSON object key .* at position \d+/);
   assert.equal(error.message,`Malformed JSON ${read===api.readM8?'M8':kind.toLowerCase()} document`);
  }
 });
 test(`${kind} JSON preserves native syntax errors and syntax-before-duplicate precedence`,()=>{
  const samples=['{','{"a":1,}',"{'a':1}",'[1,]','{"a":01}','{"a":NaN}','{"a":Infinity}','{"a":0xFF}','/* comment */ {}','\uFEFF{}','"bad\nstring"','{"a":1,"a":2,}'];
  for(const text of samples){const native=failure(()=>JSON.parse(text));for(const read of readers){
   const error=failure(()=>read(text,{format:'json'}));assert.ok(error instanceof api.M8ReadError);assert.equal(error.code,'INVALID_FILE');
   assert.ok(error.cause instanceof SyntaxError);assert.equal(error.cause.message,native.message);
  }}
 });
 test(`${kind} JSON node budget boundary matches typed and generic routing`,()=>{
  const limit=kind==='Song'?2000000:10000;
  // root object + values array + kind string + N scalar items = N + 3 nodes.
  // Put kind last to ensure generic routing uses the complete decoded object.
  const document=count=>`{"values":[${'0,'.repeat(count-1)}0],"kind":"${kind.toLowerCase()}"}`;
  for(const read of readers){
   const accepted=failure(()=>read(document(limit-3),{format:'json'}));
   assert.ok(accepted instanceof api.M8ValidationError);assert.deepEqual(accepted.path,['formatVersion']);
   const rejected=failure(()=>read(document(limit-2),{format:'json'}));
   assert.ok(rejected instanceof api.M8ReadError);assert.equal(rejected.code,'INVALID_FILE');
   assert.ok(rejected.cause instanceof Error);assert.equal(rejected.cause.message,'Object document exceeds node budget');
  }
 });
 test(`${kind} JSON key scope and primitive root errors remain validation errors`,()=>{
  const documents=['{"left":{"a":1},"right":{"a":2}}','{"values":[{"a":1},{"a":2}]}','{"a":{"a":1}}','{"__proto__":1,"constructor":2}',String.raw`{"é":1,"e\u0301":2}`];
  for(const text of documents){
   const typed=failure(()=>api[`read${kind}`](text,{format:'json'}));
   assert.ok(typed instanceof api.M8ValidationError);assert.deepEqual(typed.path,['formatVersion']);
   const generic=failure(()=>api.readM8(text,{format:'json'}));
   assert.ok(generic instanceof api.M8ValidationError);assert.deepEqual(generic.path,['kind']);
  }
  for(const text of ['null','[]','false','42','"name"'])for(const read of readers){
   const error=failure(()=>read(text,{format:'json'}));assert.ok(error instanceof api.M8ValidationError);
   assert.deepEqual(error.path,[]);assert.equal(error.context,read===api.readM8?'readM8':`read${kind}`);
  }
 });
}
test('JSON scanner retains native numbers, strings, booleans, null and prototype-sensitive keys',()=>{
 const text=String.raw`{"values":[-0,0,1.25,1e2,-2.5e-2,9007199254740993,1e400,true,false,null,"0x7F","\\\"{}:[]","\u0000","\uD800","😀"],"__proto__":{"marker":7},"constructor":3}`;
 const result=parseJSONText(text),native=JSON.parse(text);assert.deepEqual(result,native);
 assert.ok(Object.is(result.values[0],-0));assert.equal(result.values[5],9007199254740992);
 assert.equal(result.values[6],Infinity);assert.equal(result.values[10],'0x7F');
 assert.ok(Object.hasOwn(result,'__proto__'));assert.equal(Object.getPrototypeOf(result),Object.prototype);
 assert.equal(Object.prototype.marker,undefined);
});
test('JSON duplicate diagnostics identify the decoded key and zero-based UTF-16 position',()=>{
 const text=String.raw`{"a":1,"\u0061":2}`;
 assert.equal(failure(()=>parseJSONText(text)).message,'Duplicate JSON object key "a" at position 7');
});
test('JSON key scanner handles nested arrays without recursive scanning',()=>{
 const text='['.repeat(12000)+'{"x":1}'+']'.repeat(12000);
 let result=parseJSONText(text);for(let i=0;i<12000;i++)result=result[0];assert.deepEqual(result,{x:1});
});
test('JSON escaped key variants reject duplicates but allow reuse in separate scopes',()=>{
 const keys=['a','a"b','a\\b','\n','\u0000','😀','__proto__','constructor','é','e\u0301'];
 for(const key of keys){
  const literal=JSON.stringify(key),escaped='"'+Array.from({length:key.length},(_,i)=>'\\u'+key.charCodeAt(i).toString(16).padStart(4,'0')).join('')+'"';
  assert.throws(()=>parseJSONText(`{${literal}:0,${escaped}:1}`),SyntaxError);
  assert.deepEqual(parseJSONText(`[{${literal}:0},{${escaped}:1}]`),JSON.parse(`[{${literal}:0},{${escaped}:1}]`));
 }
});
