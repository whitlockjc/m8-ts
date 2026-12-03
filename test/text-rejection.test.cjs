'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),YAML=require('yaml'),{root}=require('../scripts/source.cjs');
const encode=(doc,format)=>format==='json'?JSON.stringify(doc):YAML.stringify(doc);
const bytes=(fw,folder,file)=>fs.readFileSync(`${root}/fixtures/${fw}/${folder}/${file}`);
function failure(fn){try{fn();}catch(error){return error;}assert.fail('Expected rejection');}
function validation(error,context,path){assert.ok(error instanceof a.M8ValidationError);assert.equal(error.code,'INVALID_VALUE');assert.equal(error.context,context);assert.deepEqual(error.path,path);assert.ok(Object.isFrozen(error.path));}
function parity(kind,text,format,path){
 const typed=failure(()=>a[`read${kind}`](text,{format})),generic=failure(()=>a.readM8(text,{format}));
 validation(typed,`read${kind}`,path);validation(generic,'readM8',path);return [typed,generic];
}
const cases=[
 ['Scale','scales','CHROMATIC_DEFAULT.m8n',d=>{d.data.intervals[0].enabled='ON';},['data','intervals',0,'enabled']],
 ['Theme','themes','DEFAULT.m8t',d=>{d.data.background.r=256;},['data','background','r']],
 ['Instrument','instruments','WAV_DEFAULT.m8i',d=>{d.data.parameters.size=256;},['data','parameters','size']],
 ['Song','songs','DEFAULT.m8s',d=>{d.data.rows[0].tracks['1'].chain=256;},['data','rows',0,'tracks','1','chain']]
];
for(const [kind,folder,file,change,path] of cases)for(const format of ['json','yaml']){
 test(`${kind} ${format} typed/generic root and input error paths`,()=>{
  parity(kind,new Uint8Array(),format,['input']);
  for(const value of [null,[],true,'not an object'])parity(kind,encode(value,format),format,[]);
 });
 test(`${kind} ${format} typed/generic nested and envelope error paths`,()=>{
  const original=a[`read${kind}`](bytes('6.5.x',folder,file));
  const doc=JSON.parse(a[`write${kind}`](original,{format:'json'}));change(doc);
  const errors=parity(kind,encode(doc,format),format,path);assert.equal(errors[0].expected,errors[1].expected);
  assert.equal(Object.hasOwn(errors[0],'cause'),Object.hasOwn(errors[1],'cause'));
  doc.formatVersion=2;parity(kind,encode(doc,format),format,['formatVersion']);
 });
 test(`${kind} ${format} malformed text retains read-error causes`,()=>{
  const samples=format==='json'?['{','{"a":1,"a":2}']:['a: 1\na: 2','a: !unsafe x','a: &a [*a]','? [a, b]\n: c'];
  for(const text of samples)for(const read of [a[`read${kind}`],a.readM8]){
   const error=failure(()=>read(text,{format}));assert.ok(error instanceof a.M8ReadError);assert.equal(error.code,'INVALID_FILE');assert.ok(error.cause instanceof Error);
  }
 });
}
for(const [kind,folder,file] of [['Instrument','instruments','WAV_DEFAULT.m8i'],['Song','songs','DEFAULT.m8s']])
 for(const [fw,other] of [['6.5.x','6.6.x'],['6.6.x','6.5.x']])for(const format of ['json','yaml'])
  test(`${kind} ${fw} ${format} rejects a supported but mismatched snapshot schema`,()=>{
   const original=a[`read${kind}`](bytes(fw,folder,file)),before=a[`write${kind}`](original);
   const doc=JSON.parse(a[`write${kind}`](original,{format:'json'}));doc.preservation.bytes=bytes(other,folder,file).toString('base64');
   for(const error of parity(kind,encode(doc,format),format,['preservation','bytes']))assert.match(error.expected,/matching schemaVersion/);
   assert.deepEqual(Buffer.from(a[`write${kind}`](original)),Buffer.from(before));
  });
function parserResult(kind,text,above,reason){
 for(const read of [a[`read${kind}`],a.readM8]){
  const error=failure(()=>read(text,{format:'yaml'}));
  if(above){assert.ok(error instanceof a.M8ReadError);assert.equal(error.code,'INVALID_FILE');assert.ok(error.cause instanceof Error);assert.match(error.cause.message,reason);}
  else {assert.ok(error instanceof a.M8ValidationError);assert.deepEqual(error.path,['formatVersion']);}
 }
}
// Deliberately incomplete envelopes distinguish parser-budget acceptance from
// domain acceptance: below-limit parsing reaches formatVersion validation.
for(const kind of ['Scale','Theme','Instrument','Song'])test(`${kind} YAML alias-expansion boundary and generic routing`,()=>{
 const limit=kind==='Song'?100000:100;
 const text=n=>kind==='Song'
  ?`kind: song\nseed: &s 0\nchunk: &c [${Array(999).fill('*s').join(',')}]\nvalues: [${Array(n).fill('*c').join(',')}]`
  :`kind: ${kind.toLowerCase()}\nseed: &s 0\nvalues: [${Array(n).fill('*s').join(',')}]`;
 // Counting includes the anchor. Nested Song aliases have weight 1000, so
 // 99 references reach exactly 100000; one more exceeds the expansion limit.
 // This avoids a costly flat list of 100000 aliases while testing the same guard.
 const below=kind==='Song'?99:limit-1;
 parserResult(kind,text(below),false);parserResult(kind,text(below+1),true,/alias count/i);
});
for(const [kind,chunk,repeats,tail,budget] of [['Scale',100,97,98,10000],['Song',1000,1996,999,2000000]])
 test(`${kind} YAML visited-node boundary and generic routing`,()=>{
  const text=n=>`kind: ${kind.toLowerCase()}\ndata: &chunk [${Array(chunk).fill('0').join(',')}]\nvalues: [${Array(repeats).fill('*chunk').join(',')}]\ntail: [${Array(n).fill('0').join(',')}]`;
  assert.equal(5+chunk+repeats*(chunk+1)+tail,budget);
  parserResult(kind,text(tail),false);parserResult(kind,text(tail+1),true,/node budget/);
 });
for(const fw of ['6.5.x','6.6.x'])for(const format of ['json','yaml'])test(`${fw} ${format} unknown PPQ rejects without losing binary bytes`,()=>{
 const input=bytes(fw,'songs','DEFAULT.m8s'),song=a.readSong(input),doc=JSON.parse(a.writeSong(song,{format:'json'}));
 const {songLayouts}=require('../dist/generated/song-encoding');const layout=songLayouts[song.schema.version],bank=layout.fields.find(f=>f.id==='groove_ppqs');assert.ok(bank);
 const changed=Buffer.from(input);changed[layout.headerSize+bank.offset]=7;
 const unknown=a.readSong(changed),path=['data','grooves',0,'ppq'];
 for(const preserveBytes of [true,false])validation(failure(()=>a.writeSong(unknown,{format,preserveBytes})),'writeSong',path);
 assert.deepEqual(Buffer.from(a.writeSong(unknown)),changed);assert.deepEqual(Buffer.from(a.writeSong(unknown.clone())),changed);
 // Even a known semantic PPQ cannot silently convert an unknown stored selector.
 doc.preservation.bytes=changed.toString('base64');
 for(const error of parity('Song',encode(doc,format),format,path))assert.match(error.expected,/known PPQ/);
 for(const value of [7,null,{unknownSelector:7}]){
  const invalid=structuredClone(doc);invalid.data.grooves[0].ppq=value;
  parity('Song',encode(invalid,format),format,path);
 }
});

for(const format of ['json','yaml'])test(`${format} semantic-only PPQ rejects unsupported representations`,()=>{
 const doc=JSON.parse(a.writeSong(new a.Song({}, {schemaVersion:'6.6.2'}),{format:'json',preserveBytes:false}));
 for(const value of [7,null,{unknownSelector:7}]){
  const invalid=structuredClone(doc);invalid.data.grooves[0].ppq=value;
  parity('Song',encode(invalid,format),format,['data','grooves',0,'ppq']);
 }
});
