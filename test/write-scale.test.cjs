'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Scale,Song,readScale,readSong,writeScale,M8ValidationError}=require('../dist/src');
const {scaleRecords}=require('../dist/generated/scale-encoding');
const bytes=p=>fs.readFileSync(`${root}/fixtures/${p}`);
const baseline=()=>bytes('6.5.x/scales/CHROMATIC_DEFAULT.m8n');
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
for(const path of ['6.5.x/scales/CHROMATIC_DEFAULT.m8n','6.5.x/scales/MODIFIED.m8n','6.6.x/scales/CHROMATIC.m8n','6.6.x/scales/SCALE_A.m8n','6.6.x/scales/SCALE_B.m8n'])test(`lossless Scale writing: ${path}`,()=>{
 const source=bytes(path),scale=readScale(source);
 for(const copy of [scale,scale.clone(),new Scale(scale)])equal(writeScale(copy),source);
 const output=writeScale(scale);output.fill(0);equal(writeScale(scale),source);
 equal(scale.metadata.source.bytes,source);
});
test('new defaults match independently saved fixtures; edited fields decode correctly',()=>{
 equal(writeScale(new Scale()),baseline());equal(writeScale(new Scale()),bytes('6.6.x/scales/CHROMATIC.m8n'));
 const scale=new Scale({name:'CUSTOM',tune:442});scale.intervals[0].disable();scale.intervals[1].offset=-0.25;
 const output=writeScale(scale),decoded=readScale(output);
 assert.equal(decoded.name,'CUSTOM');assert.equal(decoded.tune,442);assert.equal(decoded.intervals[0].enabled,false);assert.equal(decoded.intervals[1].offset,-0.25);
 equal(output.slice(40,56),Buffer.from('CUSTOM\0\0\0\0\0\0\0\0\0\0'));
 assert.equal(scale.metadata.source,undefined);
});
// Authoring inputs are transcribed from the fixture manifests/UI evidence, not
// obtained by reading the expected file through this library. No source encoding
// snapshot is attached to these fresh objects.
const modifiedIntervals=[23.99,1.02,3.04,5.06,7.08,9.10,-20.19,-18.17,-16.15,-14.13,-12.11,-22.98]
 .map((offset,index)=>({enabled:index%2===0,offset}));
const authoredCases=[
 {path:'6.6.x/scales/SCALE_A.m8n',options:{name:'SCALE_A',tune:440}},
 {path:'6.6.x/scales/SCALE_B.m8n',options:{name:'SCALE_B',tune:441}},
];
const authoringRoutes={
 constructor:options=>new Scale(options),
 setters:options=>{
  const scale=new Scale();scale.name=options.name;scale.tune=options.tune;
  for(const [index,interval] of (options.intervals??[]).entries()){
   scale.intervals[index].offset=interval.offset;
   if(interval.enabled)scale.intervals[index].enable();else scale.intervals[index].disable();
  }
  return scale;
 },
};
for(const [route,create] of Object.entries(authoringRoutes)){
 for(const {path,options} of authoredCases)test(`fresh ${route} authoring exactly recreates M8 fixture: ${path}`,()=>{
  const scale=create(options);assert.equal(scale.metadata.source,undefined);
  equal(writeScale(scale),bytes(path));
  equal(writeScale(scale.clone()),bytes(path));
 });
 test(`fresh ${route} authoring isolates MODIFIED's observed tuning precision difference`,()=>{
  const scale=create({name:'MODIFIED',tune:439.97,intervals:modifiedIntervals});
  assert.equal(scale.metadata.source,undefined);
  const actual=Buffer.from(writeScale(scale)),expected=bytes('6.5.x/scales/MODIFIED.m8n');
  // Manifest records 80 C2 F5 BC. Fresh numeric authoring encodes -0.03 as
  // 8F C2 F5 BC. UI precision alone does not identify the original float encoding.
  equal(expected.subarray(56),[0x80,0xc2,0xf5,0xbc]);
  equal(actual.subarray(56),[0x8f,0xc2,0xf5,0xbc]);
  assert.deepEqual([...actual.keys()].filter(i=>actual[i]!==expected[i]),[56]);
  equal(actual.subarray(0,56),expected.subarray(0,56));
  assert.equal(readScale(actual).tuneDisplay,'439.97');
  assert.equal(readScale(expected).tuneDisplay,'439.97');
 });
}
test('public edits reproduce the recorded SCALE_A to SCALE_B transition exactly',()=>{
 const scale=readScale(bytes('6.6.x/scales/SCALE_A.m8n'));
 scale.name='SCALE_B';scale.tune=441;
 equal(writeScale(scale),bytes('6.6.x/scales/SCALE_B.m8n'));
});
test('private encodings retain padding, high bits, disabled outliers and float32 representations',()=>{
 for(const tune of [-0,1e-40,1e20,-100]){
  const source=Buffer.from(baseline());source.writeUInt16LE(0xf002,14);source.writeInt16LE(-32768,16);source.writeInt16LE(32767,18);source.writeFloatLE(tune,56);
  source[40]=65;source[41]=0;source.fill(0x91,42,56);
  const scale=readScale(source);
  for(const copy of [scale,scale.clone(),new Scale(scale)])equal(writeScale(copy),source);
  scale.intervals[2].enable();const expected=Buffer.from(source);expected.writeUInt16LE(0xf006,14);equal(writeScale(scale),expected);
  scale.name='B';const changed=writeScale(scale);equal(changed.slice(40,56),Buffer.from('B\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0'));
  scale.name='A';equal(writeScale(scale),expected);
 }
 const source=Buffer.from(baseline());source[40]=0x81;
 const scale=readScale(source);assert.equal(scale.name,null);equal(writeScale(new Scale(scale)),source);
 assert.throws(()=>writeScale(new Scale({name:null})),M8ValidationError);
});
for(const version of ['6.5.x','6.6.x'])test(`embedded encoding survives Song copies and replacement: ${version}`,()=>{
 const source=bytes(`${version}/songs/DEFAULT.m8s`),song=readSong(source);
 const layout=scaleRecords[`song:${song.schema.version}`];
 // Deliberately noncanonical padding in an embedded name must survive every copy route.
 source[layout.offset+26]=65;source[layout.offset+27]=0;source.fill(0xab,layout.offset+28,layout.offset+42);
 const loaded=readSong(source);
 for(const copy of [loaded,loaded.clone(),new Song(loaded)]){
  for(let i=0;i<16;i++)equal(writeScale(copy.scales[i]),Buffer.concat([baseline().subarray(0,14),source.subarray(layout.offset+i*46,layout.offset+(i+1)*46)]));
 }
 song.setScale(1,loaded.scales[0]);equal(writeScale(song.scales[1]),writeScale(loaded.scales[0]));
});
test('wrong and forged writer inputs report structured validation errors',()=>{
 for(const value of [undefined,null,{},[],new Uint8Array(),Object.create(Scale.prototype),new Proxy(new Scale(),{})])assert.throws(()=>writeScale(value),error=>{
  assert.ok(error instanceof M8ValidationError);assert.equal(error.context,'writeScale');assert.deepEqual(error.path,['scale']);return true;
 });
});


test('TUNE Song evidence distinguishes fresh authoring from preserved edit-history precision',()=>{
 const a=readSong(bytes('6.6.x/songs/TUNE_A.m8s')).scales[0];
 const b=readSong(bytes('6.6.x/songs/TUNE_B.m8s')).scales[0];
 const record=scale=>Buffer.from(writeScale(scale)).subarray(14);
 const sourceRecord=suffix=>bytes(`6.6.x/songs/TUNE_${suffix}.m8s`).subarray(0x1aa7e,0x1aaac);
 assert.equal(a.tuneDisplay,'439.97');assert.equal(b.tuneDisplay,'439.97');
 for(const [scale,suffix]of [[a,'A'],[b,'B']]){
  equal(record(scale),sourceRecord(suffix));
  equal(record(scale.clone()),sourceRecord(suffix));
  equal(record(new Scale(scale)),sourceRecord(suffix));
 }
 equal(record(new Scale({tune:439.97})),sourceRecord('A'));
 const authored=new Scale();authored.tune=439.97;equal(record(authored),sourceRecord('A'));
 assert.notDeepEqual(sourceRecord('A'),sourceRecord('B'));
 equal(record(b).subarray(42),bytes('6.5.x/scales/MODIFIED.m8n').subarray(56));
 // Explicit reassignment authors a value; it does not replay the M8 edit history.
 const reassigned=b.clone();reassigned.tune=439.97;
 equal(record(reassigned),sourceRecord('A'));equal(record(b),sourceRecord('B'));
});
