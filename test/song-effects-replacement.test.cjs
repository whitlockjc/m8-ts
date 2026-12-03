'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`);
const read=v=>api.readSong(bytes(v));
const keys=['modFx','delay','reverb'];
const children=e=>keys.flatMap(k=>[e[k],e[k].eq,e[k].eq.lowBand,e[k].eq.midBand,e[k].eq.highBand]);
for(const version of ['6.5.x','6.6.x'])test(`${version} Song Effects replacement copies all children and preserves other resources`,()=>{
 const song=read(version),prior=song.effects,source=prior.clone();
 const resources=['mixer','midiSettings','instruments','midiMappings','eqs','rows','tables','chains','phrases','grooves','scales','metadata'];
 const before=resources.map(k=>song[k]);source.delay.feedback=123;source.reverb.decay=45;source.modFx.depth=67;
 song.effects=source;const installed=song.effects;assert.notEqual(installed,source);assert.notEqual(installed,prior);
 assert.deepEqual(installed,source);children(installed).forEach((c,i)=>assert.notEqual(c,children(source)[i]));
 source.delay.feedback=124;source.reverb.eq.lowBand.gain=1;prior.modFx.depth=68;
 assert.equal(installed.delay.feedback,123);assert.equal(installed.modFx.depth,67);assert.notEqual(installed.reverb.eq.lowBand.gain,1);
 installed.reverb.decay=46;assert.equal(source.reverb.decay,45);
 song.effects=installed;assert.notEqual(song.effects,installed);assert.deepEqual(song.effects,installed);
 for(const value of [null,undefined,{},[],0,'effects',true,song.mixer,source.delay,Object.create(api.Effects.prototype),{modFx:source.modFx,delay:source.delay,reverb:source.reverb}]){
  const current=song.effects;assert.throws(()=>{song.effects=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Song.effects');assert.equal(song.effects,current);
 }
 resources.forEach((k,i)=>assert.equal(song[k],before[i]));
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){
  assert.notEqual(copy.effects,song.effects);assert.deepEqual(copy.effects,song.effects);
  children(copy.effects).forEach((c,i)=>assert.notEqual(c,children(song.effects)[i]));
 }
});
test('Song Effects replacement enforces schema context with and without source metadata',()=>{
 const old=read('6.5.x'),modern=read('6.6.x');old.effects.modFx.type=0;modern.effects.modFx.type=0;
 for(const [original,other] of [[old,modern],[modern,old]])for(const song of [original,fixtureConstruct(api.Song, original)]){
  const before=song.effects;
  assert.throws(()=>{song.effects=other.effects},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Song.effects');
  assert.equal(song.effects,before);
  song.effects=before.clone();assert.notEqual(song.effects,before);assert.deepEqual(song.effects,before);
  assert.throws(()=>{song.effects.modFx=other.effects.modFx},api.M8ValidationError);
  assert.throws(()=>{song.clone().effects=other.effects},api.M8ValidationError);
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} replacement preserves unknown ModFX and EQ outliers through clones`,()=>{
 const raw=bytes(version);raw[0x1a5da]=255;
 raw[0x1b65e]=255;raw.writeUInt16LE(65535,0x1b65f);raw.writeInt16LE(-32768,0x1b661);raw[0x1b663]=255;
 const source=api.readSong(raw);for(const key of keys)source.effects[key].eq=source.mixer.eq;
 const song=read(version);song.effects=source.effects;
 for(const copy of [song,song.clone(),fixtureConstruct(api.Song, song)]){
  assert.deepEqual(copy.effects,source.effects);assert.equal(copy.effects.modFx.type.value,255);assert.equal(copy.effects.modFx.type.known,false);
  assert.throws(()=>{copy.effects.modFx.type=255},api.M8ValidationError);
  for(const key of keys){assert.equal(copy.effects[key].eq.lowBand.gain,-327.68);assert.equal(copy.effects[key].eq.lowBand.frequency,65535);}
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes(version));
 assert.deepEqual(Buffer.from(source.metadata.source.bytes),raw);
});
