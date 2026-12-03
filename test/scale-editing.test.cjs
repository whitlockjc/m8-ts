'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {scaleFromValues,scaleStateOf}=require('../dist/src/models');
const {root}=require('../scripts/source.cjs');
const {readScale,readSong,Scale,ScaleInterval,M8ValidationError}=require('../dist/src');
const load=()=>readScale(fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`));
test('Scale setters derive displays, packed flags and units without altering source bytes',()=>{
 const s=load(),original=s.metadata.source.bytes;
 assert.equal('enabledNotes' in s,false);assert.equal('display' in s,false);assert.equal('display' in s.intervals[0],false);
 assert.equal(s.intervals[0].enabledDisplay,'ON');
 s.name='CUSTOM';s.tune=442;s.intervals[0].disable();s.intervals[1].offset=-0.25;
 assert.equal(s.name,'CUSTOM');assert.equal(scaleStateOf(s).tuningOffsetHz,2);assert.equal(s.tuneDisplay,'442.00');
 assert.equal(scaleStateOf(s).enabledNotes&1,0);assert.equal(s.intervals[0].offsetDisplay,null);
 assert.equal(s.intervals[1].offset,-0.25);assert.equal(s.intervals[1].offsetDisplay,'-00.25');
 s.intervals[0].enable();assert.equal(scaleStateOf(s).enabledNotes&1,1);
 assert.deepEqual(s.metadata.source.bytes,original);
});
test('invalid JavaScript assignments reject atomically and derived values stay readonly',()=>{
 const s=load(),n=s.intervals[0];
 for(const [obj,key,values] of [[s,'name',[42,'x'.repeat(17),'bad\0name']],[s,'tune',[NaN,Infinity,'442',1e40,1n,Symbol('bad')]],[n,'offset',[NaN,Infinity,'0.25',1n,Symbol('bad'),0.001,24.01,-24.01,327.68,-327.69]]]){
  for(const v of values){const before=JSON.stringify(s);assert.throws(()=>{obj[key]=v},M8ValidationError);assert.equal(JSON.stringify(s),before);}
 }
 for(const [obj,key,value] of [[s,'enabledNotes',0],[s,'tuningOffsetHz',3],[s,'tuneDisplay','bad'],[s,'intervals',[]],[n,'offsetHundredths',3],[n,'offsetDisplay','bad'],[n,'enabledDisplay','bad']])assert.throws(()=>{obj[key]=value},TypeError);
 assert.throws(()=>s.intervals.push(n),TypeError);assert.throws(()=>s.intervals.pop(),TypeError);
 assert.throws(()=>{s.intervals[0]=n},TypeError);assert.throws(()=>{s.intervals.length=0},TypeError);
 assert.equal(s.intervals.length,12);
 n.offset=-24;assert.equal(n.offset,-24);n.offset=24;assert.equal(n.offset,24);
});
test('clones and embedded scales retain independent validated editing',()=>{
 const s=load(),copy=new Scale(s),note=new ScaleInterval(s.intervals[0]);
 copy.intervals[0].offset=0.25;note.offset=0.5;assert.equal(s.intervals[0].offset,0);
 const song=readSong(fs.readFileSync(`${root}/fixtures/6.5.x/songs/DEFAULT.m8s`));
 const embedded=song.scales[0],other=song.scales[1];
 assert.ok(embedded instanceof Scale);embedded.tune=443;embedded.intervals[0].offset=0.75;
 assert.equal(scaleStateOf(embedded).tuningOffsetHz,3);assert.notEqual(other.intervals[0].offset,0.75);
});
test('note edits preserve unmodeled high mask bits',()=>{
 const s=load(),copy=scaleFromValues({...scaleStateOf(s),enabledNotes:scaleStateOf(s).enabledNotes|0xf000});
 copy.intervals[0].disable();assert.equal(scaleStateOf(copy).enabledNotes&0xf000,0xf000);
});

test('renaming preserves a tiny stored tuning offset',()=>{
 const s=load(),small=1e-20;
 const copy=scaleFromValues({...scaleStateOf(s),tuningHz:440+small,tuningOffsetHz:small});
 copy.name='RENAMED';assert.equal(scaleStateOf(copy).tuningOffsetHz,small);
});
