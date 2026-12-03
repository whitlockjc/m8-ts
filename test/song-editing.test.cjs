'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {fxs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const bytes=(range='6.5.x',name='DEFAULT')=>fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`);
const values=song=>{const {scale,key,metadata,...rest}=song;return {...rest,key:key.value};};
for(const range of ['6.5.x','6.6.x'])test(`Song settings edit and Scale selection ${range}`,()=>{
 const song=api.readSong(bytes(range)),original=song.metadata.source.bytes;
 assert.equal(song.scale,song.scales[song.scaleIndex]);
 song.name='TWELVECHARS!';song.tempo=121.99;song.transpose=255;song.groove=31;
 song.scaleIndex=15;song.key=api.Song.resolveKey('E').value;
 assert.equal(song.scale,song.scales[15]);song.scale.name='EDIT';assert.equal(song.scales[15].name,'EDIT');
 assert.equal(song.scaleNoteDisplay(0),'E');song.scales[15].name='RENAMED';assert.equal(song.scale.name,'RENAMED');
 song.scaleIndex=0;assert.equal(song.key.label,'E');assert.notEqual(song.scale.name,'RENAMED');
 song.key=7;assert.equal(song.scaleIndex,0);assert.equal(song.scaleNoteDisplay(0),'G');
 const q={mode:'steps',steps:255};song.liveQuantize=q;q.steps=1;assert.equal(song.liveQuantize.steps,255);
 assert.ok(Object.isFrozen(song.liveQuantize));assert.throws(()=>{song.liveQuantize.steps=1},TypeError);
 song.liveQuantize={mode:'chain_length'};assert.deepEqual(song.liveQuantize,{mode:'chain_length'});
 assert.throws(()=>{song.scale=new api.Scale()},TypeError);assert.throws(()=>{song.scales=[]},TypeError);
 assert.throws(()=>song.scales.pop(),TypeError);assert.deepEqual(song.metadata.source.bytes,original);
});
test('Song setters reject invalid values atomically in JavaScript',()=>{
 const song=api.readSong(bytes());
 const cases={name:[null,12,{},'x'.repeat(13),'bad\0name','é'],tempo:[0,0.99,999.01,1000,-1,NaN,Infinity,'120',null,undefined],
 transpose:[-1,256,0.5,'1',true,null,NaN],groove:[-1,32,255,0.5,'1',null,NaN],scaleIndex:[-1,16,0.5,'1',null,NaN],
 key:[-1,12,15,16,0.5,'C',null,NaN],liveQuantize:[null,0,{}, {mode:'steps'}, {mode:'steps',steps:0},{mode:'steps',steps:256},{mode:'steps',steps:0.5},{mode:'chain_length',steps:1},{mode:'nope'},{mode:'steps',steps:1,extra:1}]};
 for(const [key,invalids] of Object.entries(cases))for(const value of invalids){
  const before=song[key];assert.throws(()=>{song[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).startsWith('Song.'));assert.deepEqual(song[key],before);
 }
 for(const tempo of [1,1.01,998.99,999]){song.tempo=tempo;assert.equal(song.tempo,tempo);}
 for(let key=0;key<16;key++){
  const resolved=api.Song.resolveKey(key);assert.equal(resolved.value,key);assert.ok(Object.isFrozen(resolved));
  if(key<12){assert.deepEqual(api.Song.resolveKey(resolved.id),resolved);assert.deepEqual(api.Song.resolveKey(resolved.label),resolved);song.key=key;}
  else {assert.equal(resolved.known,false);assert.throws(()=>{song.key=resolved.value},api.M8ValidationError);}
 }
 for(const value of [-1,16,null,{},'not a key',true,0.5,NaN])assert.throws(()=>api.Song.resolveKey(value),api.M8ValidationError);
});
test('complete Song inputs enforce authoring constraints and remain detached',()=>{
 const song=api.readSong(bytes()),input=values(song);
 for(const [key,value] of [['tempo',0],['tempo',1000],['name',null],['groove',32],['key',12],['scaleIndex',16]])
  assert.throws(()=>fixtureConstruct(api.Song, {...input,[key]:value}),api.M8ValidationError);
 let reads=0;const created=fixtureConstruct(api.Song, {...input,get tempo(){return ++reads===1?150:1000;}});
 assert.equal(reads,1);assert.equal(created.tempo,150);assert.equal(created.metadata.source,undefined);
 const keyBefore=created.key.value;input.key=9;assert.equal(created.key.value,keyBefore);
});
for(const range of ['6.5.x','6.6.x'])test(`Song cloning preserves unknown settings and source bytes ${range}`,()=>{
 const b=bytes(range);b.writeFloatLE(1000,0x8f);b[0xbc]=255;b[0xbb]=0xff;b[0x94]=0x81;
 const song=api.readSong(b);assert.equal(song.tempo,1000);assert.equal(song.groove,255);assert.equal(song.key.value,15);assert.equal(song.name,null);
 assert.equal(song.scale,song.scales[15]);assert.equal(song.scaleNoteDisplay(0),null);
 const cloned=song.clone();
 for(const copy of [cloned,fixtureConstruct(api.Song, song)]){
  assert.equal(copy.tempo,1000);assert.equal(copy.groove,255);assert.equal(copy.name,null);assert.equal(copy.key.value,15);
  if(copy===cloned){assert.deepEqual(Buffer.from(copy.metadata.source.bytes),b);assert.notEqual(copy.metadata.source.bytes,song.metadata.source.bytes);}else assert.equal(copy.metadata.source,undefined);
  copy.transpose=4;assert.equal(copy.groove,255);assert.equal(copy.key.value,15);assert.equal(copy.tempo,1000);
  copy.name='EDIT';copy.tempo=120;copy.groove=0;copy.key=0;
  assert.equal(song.name,null);assert.equal(song.tempo,1000);assert.equal(song.key.value,15);
  if(copy===cloned){const buf=copy.metadata.source.bytes;buf.fill(0);assert.deepEqual(Buffer.from(copy.metadata.source.bytes),b);}
 }
});
test('Song clone owns every bank and rebinds instrument and Phrase context',()=>{
 const songBytes=bytes('6.6.x');
 const instrumentBytes=fs.readFileSync(`${root}/fixtures/6.6.x/instruments/SAM_DEFAULT.m8i`);
 instrumentBytes.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes),copy=song.clone();
 for(const bank of ['instruments','scales','tables','phrases','chains','grooves','rows','eqs','midiMappings']){
  assert.notEqual(copy[bank],song[bank]);assert.equal(copy[bank].length,song[bank].length);assert.ok(Object.isFrozen(copy[bank]));
  for(let i=0;i<song[bank].length;i++)if(song[bank][i]!==null)assert.notEqual(copy[bank][i],song[bank][i]);
 }
 assert.notEqual(copy.midiSettings,song.midiSettings);assert.notEqual(copy.mixer,song.mixer);assert.notEqual(copy.effects,song.effects);
 assert.notEqual(copy.mixer.eq,song.mixer.eq);assert.notEqual(copy.effects.reverb.eq,song.effects.reverb.eq);
 assert.equal(copy.instruments[0].modulators[0].instrument,copy.instruments[0]);
 copy.instruments[0].name='CLONED';assert.notEqual(song.instruments[0].name,'CLONED');
 copy.instruments[0].parameters.start=42;assert.notEqual(song.instruments[0].parameters.start,42);
 copy.scale.name='CLONED';assert.notEqual(song.scale.name,'CLONED');
 fxs(copy.tables[0].rows[0])[0].value=42;assert.notEqual(fxs(song.tables[0].rows[0])[0].value,42);
 fxs(copy.phrases[0].rows[0])[0].value=42;assert.notEqual(fxs(song.phrases[0].rows[0])[0].value,42);
 fxs(copy.phrases[0].rows[0])[0].command=0x83;
 assert.equal(copy.phrases[0].resolveFX(0,fxSlot(0),copy.instruments[0]).command.label,'PLY');
});
