const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Scale,Song,readScale,readSong,M8ValidationError}=require('../dist/src');
const {enumValue,catalogs}=require('../dist/src/values');
const read=(kind,name)=>fs.readFileSync(`${root}/fixtures/6.5.x/${kind}/${name}`);
const eLabels=['E','F','F#','G','G#','A','A#','B','C','C#','D','D#'];
test('key E row labels match SCALES 00/0F and standalone MODIFIED captures',()=>{
 const song=readSong(read('songs','SCALES.m8s'));
 const standalone=readScale(read('scales','MODIFIED.m8n'));
 assert.equal(song.key.value,4);
 for(const scale of [song.scales[0],song.scales[15],standalone]){
  assert.deepEqual(scale.intervals.map((_,i)=>scale.noteDisplay(i,4)),eLabels);
 }
 assert.deepEqual(eLabels.map((_,i)=>song.scaleNoteDisplay(i)),eLabels);
 standalone.intervals[0].disable();standalone.intervals[0].offset=-20.19;
 assert.equal(standalone.noteDisplay(0,4),'E');
 assert.equal(standalone.intervals[0].offsetDisplay,null);
 standalone.intervals[0].enable();
 assert.equal(standalone.intervals[0].offsetDisplay,'-20.19');
});
test('synthetic chromatic rotations cover all verified keys without attaching ownership',()=>{
 const s=new Scale(),labels=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 for(let key=0;key<12;key++)for(let i=0;i<12;i++)assert.equal(s.noteDisplay(i,key),labels[(key+i)%12]);
 assert.equal('key' in s,false);
});
test('display methods reject invalid JavaScript inputs with actionable paths',()=>{
 const s=new Scale(),song=readSong(read('songs','SCALES.m8s'));
 for(const index of [-1,12,0.5,NaN,Infinity,'0',null,undefined,1n,Symbol('index')]){
  assert.throws(()=>s.noteDisplay(index,4),e=>e instanceof M8ValidationError&&diagnosticLocation(e)==='Scale.noteDisplay.index');
  assert.throws(()=>song.scaleNoteDisplay(index),e=>e instanceof M8ValidationError&&diagnosticLocation(e)==='Song.scaleNoteDisplay.index');
 }
 for(const key of [-1,12,15,0.5,NaN,Infinity,'E',null,undefined,1n,Symbol('key')])
  assert.throws(()=>s.noteDisplay(0,key),e=>e instanceof M8ValidationError&&diagnosticLocation(e)==='Scale.noteDisplay.key');
});
test('Song convenience preserves unknown key codes and does not invent labels',()=>{
 const song=readSong(read('songs','SCALES.m8s'));
 for(const value of [12,13,14,15]){
  const bytes=read('songs','SCALES.m8s');bytes[0xbb]=value<<4;
  const other=readSong(bytes);
  assert.equal(other.key.value,value);assert.equal(other.scaleNoteDisplay(0),null);
  assert.throws(()=>other.scaleNoteDisplay(12),M8ValidationError);
 }
});
