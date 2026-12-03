'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{songRowStateOf:state,songRowFromValues:hydrate}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const load=(version,name='BOOKMARKS')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
for(const version of ['6.5.x','6.6.x'])test(`${version} row replacement copies eight tracks and preserves captured references/bookmarks`,()=>{
 const song=load(version),fixture=load(version),old=song.rows.slice(),source=song.metadata.source.bytes;
 const keys=['chains','phrases','instruments','tables','grooves','scales','eqs','midiMappings','midiSettings','mixer','effects'];
 const before=keys.map(k=>song[k]);
 for(const index of [0,255]){
  const input=fixture.rows[index],original=state(input),copy=song.setRow(index,input);
  assert.equal(song.rows[index],copy);assert.notEqual(copy,input);assert.notEqual(copy.tracks,input.tracks);
  assert.deepEqual(state(copy),original);assert.deepEqual(Object.keys(copy.tracks),['1','2','3','4','5','6','7','8']);
  for(let n=1;n<=8;n++){
   assert.notEqual(copy.tracks[n],input.tracks[n]);copy.tracks[n].chain=254;
   if(input.tracks[n].bookmarked)copy.tracks[n].disableBookmark();else copy.tracks[n].enableBookmark();
  }
  assert.deepEqual(state(input),original);
  const clone=song.clone();assert.deepEqual(state(clone.rows[index]),state(copy));
  clone.rows[index].tracks[1].chain=null;assert.equal(copy.tracks[1].chain,254);
  if(copy.bookmarkColor!==null){clone.rows[index].bookmarkColor=0;assert.deepEqual(copy.bookmarkColor,input.bookmarkColor);}
  assert.throws(()=>{copy.tracks[1]=input.tracks[1]},TypeError);
 }
 for(let i=1;i<255;i++)assert.equal(song.rows[i],old[i]);assert.equal(old.length,256);assert.notEqual(old[0],song.rows[0]);
 keys.forEach((k,i)=>assert.equal(song[k],before[i]));assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.rows[0]=fixture.rows[0]},TypeError);assert.throws(()=>song.rows.push(fixture.rows[0]),TypeError);
 assert.throws(()=>{song.rows.length=0},TypeError);assert.throws(()=>{song.rows=[]},TypeError);
});
test('invalid slot/type rejects atomically and same-slot replacement is independent',()=>{
 const song=load('6.5.x'),input=song.rows[0],bank=song.rows;
 for(const index of [-1,256,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])assert.throws(()=>song.setRow(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{tracks:input.tracks,bookmarkColor:null},Object.create(api.SongRow.prototype),song.chains[0]])assert.throws(()=>song.setRow(0,value),api.M8ValidationError);
 assert.equal(song.rows,bank);const copy=song.setRow(0,input);assert.notEqual(copy,input);assert.deepEqual(state(copy),state(input));
});
test('row color layout mismatch rejects both directions, including disabled color 00',()=>{
 const legacy=load('6.5.x'),colored=load('6.6.x'),oldLegacy=legacy.rows,oldColored=colored.rows;
 assert.equal(legacy.rows[0].bookmarkColor,null);assert.notEqual(colored.rows[0].bookmarkColor,null);
 const disabled=colored.rows[0].clone();disabled.bookmarkColor=0;
 for(const [song,input] of [[legacy,colored.rows[0]],[legacy,disabled],[colored,legacy.rows[0]]]){
  const before=song.rows,source=state(input);
  assert.throws(()=>song.setRow(0,input),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Song.rows[0]');
  assert.equal(song.rows,before);assert.deepEqual(state(input),source);
 }
 assert.equal(legacy.rows,oldLegacy);assert.equal(colored.rows,oldColored);
 assert.equal(colored.setRow(0,disabled).bookmarkColor.value,0);
 // Capability is represented by immutable context, independent of provenance.
 const noMetadata=fixtureConstruct(api.Song, colored);assert.equal(noMetadata.setRow(255,disabled).bookmarkColor.value,0);
 assert.throws(()=>noMetadata.setRow(255,legacy.rows[0]),api.M8ValidationError);
});
test('unknown colors, empty bookmarked tracks and reference boundaries survive replacement and cloning',()=>{
 const song=load('6.6.x'),base=state(song.rows[0]);
 const stored={...base,tracks:[null,0,254,null,254,0,null,254],bookmarks:{trackMask:165,tracks:Array.from({length:8},(_,i)=>!!(165&(1<<i)))},bookmarkColor:{known:false,value:255,id:undefined,label:undefined}};
 const input=hydrate(stored,{schemaVersion:"6.6.2"}),installed=song.setRow(255,input);
 for(const copy of [installed,installed.clone(),song.clone().rows[255],fixtureConstruct(api.Song, song).rows[255]]){
  assert.deepEqual(state(copy),stored);assert.throws(()=>{copy.bookmarkColor=255},api.M8ValidationError);
 }
 installed.tracks[1].disableBookmark();assert.equal(input.tracks[1].bookmarked,true);
 assert.equal(installed.tracks[1].chain,null);assert.equal(installed.bookmarkColor.value,255);
 assert.throws(()=>load('6.5.x').setRow(0,input),api.M8ValidationError);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} every captured bookmark row survives replacement`,()=>{
 const song=load(version),source=load(version);
 for(let i=0;i<256;i++)assert.deepEqual(state(song.setRow(i,source.rows[i])),state(source.rows[i]));
 const clone=song.clone();for(let i=0;i<256;i++)assert.deepEqual(state(clone.rows[i]),state(source.rows[i]));
});
