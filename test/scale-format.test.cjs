'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Scale,readScale,writeScale,M8ValidationError,M8ReadError}=require('../dist/src');
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
for(const firmware of ['6.5.x','6.6.x'])for(const file of fs.readdirSync(`${root}/fixtures/${firmware}/scales`).filter(n=>n.endsWith('.m8n')))
 for(const format of ['json','yaml'])test(`${format} lossless Scale fixture ${firmware}/${file}`,()=>{
  const bytes=fs.readFileSync(`${root}/fixtures/${firmware}/scales/${file}`),scale=readScale(bytes);
  const imported=readScale(writeScale(scale,{format}),{format});
  for(const value of [imported,imported.clone(),new Scale(imported)])equal(writeScale(value),bytes);
  assert.equal(imported.metadata.source,undefined);
 });
for(const format of ['json','yaml'])test(`${format} authoring documents and edited preservation snapshots`,()=>{
 const scale=new Scale({name:'CUSTOM',tune:439.97});scale.intervals[3].disable();scale.intervals[4].offset=-0.25;
 const text=writeScale(scale,{format,preserveBytes:false});assert.ok(!text.includes('preservation'));
 equal(writeScale(readScale(text,{format})),writeScale(scale));
 const document=JSON.parse(writeScale(scale,{format:'json'}));
 document.data.name='EDITED';document.data.tune=442.25;document.data.intervals[2]={enabled:false,offset:1.25};
 const input=format==='json'?JSON.stringify(document):require('yaml').stringify(document);
 const edited=readScale(input,{format});const expected=scale.clone();expected.name='EDITED';expected.tune=442.25;expected.intervals[2].disable();expected.intervals[2].offset=1.25;
 equal(writeScale(edited),writeScale(expected));assert.equal(scale.name,'CUSTOM');
 const current=JSON.parse(writeScale(edited,{format:'json'}));equal(Buffer.from(current.preservation.bytes,'base64'),writeScale(expected));
});
test('stored outliers, undecodable name, mask high bits and float precision survive text',()=>{
 const bytes=Buffer.from(writeScale(new Scale()));bytes.writeUInt16LE(0xF555,14);bytes.writeInt16LE(30000,16);bytes[40]=0xFF;bytes.writeFloatLE(-0.030000001,56);
 const scale=readScale(bytes);
 for(const format of ['json','yaml'])equal(writeScale(readScale(writeScale(scale,{format}),{format})),bytes);
 assert.throws(()=>writeScale(scale,{format:'json',preserveBytes:false}),e=>e instanceof M8ValidationError && e.expected.includes('preserveBytes'));
 const doc=JSON.parse(writeScale(scale,{format:'json'}));doc.data.intervals[0].offset=301;
 assert.throws(()=>readScale(JSON.stringify(doc),{format:'json'}),e=>e instanceof M8ValidationError && JSON.stringify(e.path)==='["data","intervals",0,"offset"]');
});
test('text validation is complete, explicit and path-aware',()=>{
 const good=JSON.parse(writeScale(new Scale(),{format:'json'}));
 for(const [change,path] of [
  [d=>delete d.data.intervals,['data','intervals']], [d=>d.extra=1,['extra']],
  [d=>d.data.intervals[0].enabled=1,['data','intervals',0,'enabled']],
  [d=>d.schemaVersion='6.6.x',['schemaVersion']], [d=>d.formatVersion=2,['formatVersion']],
  [d=>d.kind='song',['kind']], [d=>d.preservation.bytes='AA==',['preservation','bytes']],
  [d=>d.preservation.bytes='AB==',['preservation','bytes']], [d=>d.preservation.encoding='hex',['preservation','encoding']],
  [d=>{delete d.preservation;d.data.tune=439.971;},['data','tune']],
  [d=>{delete d.preservation;d.data.intervals[0].offset=25;},['data','intervals',0,'offset']],
 ]) {const d=structuredClone(good);change(d);assert.throws(()=>readScale(JSON.stringify(d),{format:'json'}),e=>e instanceof M8ValidationError && JSON.stringify(e.path)===JSON.stringify(path));}
 for(const [text,format] of [['{','json'],['{"a":1,"a":2}','json'],['a: 1\na: 2','yaml'],['a: !unsafe x','yaml'],['a: &a [*a]','yaml']])assert.throws(()=>readScale(text,{format}),e=>e instanceof M8ReadError && !!e.cause);
 for(const options of [null,{format:'xml'},{format:null},{format:'m8',preserveBytes:true},{format:'json',preserveBytes:0},{extra:true}])assert.throws(()=>writeScale(new Scale(),options),M8ValidationError);
 assert.throws(()=>readScale('{}'),M8ValidationError);assert.throws(()=>readScale(new Uint8Array(),{format:'json'}),M8ValidationError);
 assert.throws(()=>writeScale(Object.create(Scale.prototype),{format:'json'}),M8ValidationError);
 equal(writeScale(new Scale(),{format:'m8'}),writeScale(new Scale()));
});

test('embedded TUNE precision evidence survives text and private encoding is detached',()=>{
 const {readSong}=require('../dist/src');
 for(const file of ['TUNE_A','TUNE_B']) {
  const scale=readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/${file}.m8s`)).scales[0];
  for(const format of ['json','yaml']) {
   const imported=readScale(writeScale(scale,{format}),{format});
   equal(writeScale(imported),writeScale(scale));
   const before=writeScale(imported);scale.name='SOURCE';equal(writeScale(imported),before);
  }
 }
});

test('semantic-only exports use display precision while snapshots retain hidden fractions',()=>{
 const bytes=Buffer.from(writeScale(new Scale()));bytes.writeFloatLE(1e-12,56);
 const scale=readScale(bytes);assert.notEqual(scale.tune,440);
 const semantic=writeScale(scale,{format:'json',preserveBytes:false});
 assert.equal(JSON.parse(semantic).data.tune,440);equal(writeScale(readScale(semantic,{format:'json'})),writeScale(new Scale()));
 equal(writeScale(readScale(writeScale(scale,{format:'json'}),{format:'json'})),bytes);
});

test('format options support inherited getters, capture once, and preserve caller exceptions',()=>{
 let calls=0;const options=Object.create({get format(){calls++;return 'json';}});
 const text=writeScale(new Scale(),options);assert.equal(calls,1);
 readScale(text,options);assert.equal(calls,2);
 const cause=new Error('caller');
 assert.throws(()=>readScale(text,{get format(){throw cause;}}),error=>error===cause);
 assert.throws(()=>writeScale(new Scale(),{get preserveBytes(){throw cause;},format:'json'}),error=>error===cause);
});
