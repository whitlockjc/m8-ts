'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song');
const {songRowStateOf:stored,songRowFromValues:hydrate}=require('../dist/src/models');
const tracks=(mask=0)=>Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{chain:null,bookmarked:!!(mask&(1<<i))}]));
const input=(mask=0,color=null)=>({tracks:tracks(mask),bookmarkColor:color});
const read=range=>fs.readFileSync(`${root}/fixtures/${range}/songs/BOOKMARKS.m8s`);
for(const range of ['6.5.x','6.6.x'])test(`owned track objects reproduce all captured rows ${range}`,()=>{
 const bytes=read(range),song=api.readSong(bytes),reference=songView(api.parseM8(bytes));
 for(let i=0;i<256;i++){
  const row=song.rows[i],expected=reference.rows[i];
  assert.deepEqual(stored(row),{tracks:expected.tracks,bookmarks:{trackMask:expected.bookmarks.trackMask,tracks:expected.bookmarks.tracks},bookmarkColor:expected.bookmarkColor});
  assert.deepEqual(Object.keys(row.tracks),['1','2','3','4','5','6','7','8']);
  for(let n=1;n<=8;n++)assert.ok(row.tracks[n] instanceof api.SongRowTrack);
 }
 song.rows[254].tracks[2].enableBookmark();song.rows[254].tracks[2].chain=254;
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
test('all 256 masks and each M8 track number map independently to stored bits',()=>{
 for(let mask=0;mask<256;mask++){
  const values=input(mask),row=fixtureConstruct(api.SongRow, values);values.tracks[1].bookmarked=!values.tracks[1].bookmarked;
  assert.equal(stored(row).bookmarks.trackMask,mask);
  for(let n=1;n<=8;n++){
   const copy=row.clone(),cell=copy.tracks[n],on=row.tracks[n].bookmarked;
   const action=on?'disableBookmark':'enableBookmark';cell[action]();cell[action]();
   assert.equal(stored(copy).bookmarks.trackMask,mask^(1<<(n-1)));
   assert.equal(stored(row).bookmarks.trackMask,mask);
   cell.chain=0;cell.chain=254;assert.equal(cell.bookmarked,!on);cell.chain=null;
   assert.equal(cell.bookmarked,!on);
  }
 }
});
test('track constructors and chain edits validate in JavaScript and fixed slots cannot change',()=>{
 const row=fixtureConstruct(api.SongRow, input());
 for(const bad of [null,[],Array(8).fill(null),{}, {...tracks(),0:{chain:null,bookmarked:false}},Object.fromEntries(Object.entries(tracks()).slice(1))])
  assert.throws(()=>fixtureConstruct(api.SongRow, {...input(),tracks:bad}),api.M8ValidationError);
 for(const bad of [-1,255,256,0.5,'1',true,undefined,NaN,Infinity]){
  const before=stored(row);assert.throws(()=>{row.tracks[1].chain=bad},api.M8ValidationError);assert.deepEqual(stored(row),before);
  if(bad!==undefined)assert.throws(()=>fixtureConstruct(api.SongRow, {...input(),tracks:{...tracks(),3:{chain:bad,bookmarked:false}}}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='SongRow.tracks[3].chain');
 }
 for(const bad of [0,1,null,'true'])assert.throws(()=>new api.SongRowTrack({chain:null,bookmarked:bad}),api.M8ValidationError);
 for(const change of [()=>{row.tracks[1]=row.tracks[2]},()=>{row.tracks[9]=row.tracks[1]},()=>{delete row.tracks[1]},()=>{row.tracks={}},()=>{row.tracks[1].bookmarked=true}])assert.throws(change,TypeError);
 assert.equal(row.tracks[0],undefined);assert.equal(row.tracks[9],undefined);
 for(const old of ['bookmarks','setBookmark','enableBookmark','disableBookmark','enableTrackBookmark','disableTrackBookmark','enableRowBookmark','disableRowBookmark'])assert.equal(row[old],undefined);
 const copy=row.tracks[1].clone();copy.chain=1;copy.enableBookmark();assert.equal(row.tracks[1].chain,null);assert.equal(row.tracks[1].bookmarked,false);
});
test('row colors accept valid codes or matching named values and reject invalid edits atomically',()=>{
 const row=fixtureConstruct(api.SongRow, input(85,0)),before=stored(row);
 const codes=[0,...Array.from({length:12},(_,i)=>i+1),...Array.from({length:12},(_,i)=>i+17)];
 for(const code of codes){
  const resolved=api.SongRow.resolveBookmarkColor(code);assert.equal(resolved.known,true);
  assert.deepEqual(api.SongRow.resolveBookmarkColor(resolved.id),resolved);
  row.bookmarkColor=code;assert.deepEqual(row.bookmarkColor,resolved);
  row.bookmarkColor=resolved;assert.equal(row.bookmarkColor.value,code);
 }
 row.bookmarkColor=0;assert.deepEqual(stored(row),before);
 for(const bad of [null,undefined,-1,13,16,29,255,0.5,'TEXT:TITLES',true,{}, {value:5}, {...api.SongRow.resolveBookmarkColor(5),label:'WRONG'}]){
  assert.throws(()=>{row.bookmarkColor=bad},api.M8ValidationError);assert.deepEqual(stored(row),before);
 }
 const unsupported=fixtureConstruct(api.SongRow, input());assert.equal(unsupported.bookmarkColor,null);
 assert.throws(()=>{unsupported.bookmarkColor=0},api.M8ValidationError);
});
test('unknown colors survive hydration, edits, copy construction and cloning but cannot be authored',()=>{
 const state={tracks:Array(8).fill(null),bookmarks:{trackMask:165,tracks:Array.from({length:8},(_,i)=>!!(165&(1<<i)))},bookmarkColor:{known:false,value:255,id:undefined,label:undefined}};
 const row=hydrate(state,{schemaVersion:"6.6.2"});
 for(const copy of [row.clone(),fixtureConstruct(api.SongRow, row)]){
  assert.deepEqual(stored(copy),state);copy.tracks[1].disableBookmark();copy.tracks[8].chain=254;assert.equal(copy.bookmarkColor.value,255);
  copy.bookmarkColor=5;assert.equal(row.bookmarkColor.value,255);
 }
 assert.throws(()=>fixtureConstruct(api.SongRow, input(0,state.bookmarkColor)),api.M8ValidationError);
 assert.throws(()=>hydrate({...state,bookmarks:{trackMask:1,tracks:Array(8).fill(false)}}),api.M8ValidationError);
});
for(const range of ['6.5.x','6.6.x'])test(`Songs copy tracks independently ${range}`,()=>{
 const song=api.readSong(read(range)),{scale,key,metadata,...fields}=song;
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song),fixtureConstruct(api.Song, {...fields,key:key.value})]){
  const before=stored(song.rows[0]);copy.rows[0].tracks[1].chain=254;copy.rows[0].tracks[1].disableBookmark();
  assert.deepEqual(stored(song.rows[0]),before);assert.notEqual(copy.rows[0].tracks[1],song.rows[0].tracks[1]);
 }
 const rows=[...song.rows];rows[2]=input(0,range==='6.5.x'?null:0);const copy=fixtureConstruct(api.Song, {...fields,key:key.value,rows});
 copy.rows[2].tracks[8].enableBookmark();assert.equal(rows[2].tracks[8].bookmarked,false);
});
