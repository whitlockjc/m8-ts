'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {effectStateOf}=require('../dist/src/models'),{songView}=require('../dist/src/song');
const typeText=t=>api.display.hex(t.value)+(t.label===undefined?'':' '+t.label);
for(const [range,name] of [['6.5.x','DEFAULT'],['6.5.x','EFFECTS'],['6.6.x','DEFAULT'],['6.6.x','MODFX_COMB']])test(`${range} ${name} Effects format from numeric fields and retain fixture projections`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`),song=api.readSong(bytes),legacy=songView(api.parseM8(bytes));
 for(const key of ['modFx','delay','reverb']){
  const effect=song.effects[key];assert.equal('display' in effect,false);assert.throws(()=>{effect.display={}},TypeError);
  const state=effectStateOf(effect);assert.deepEqual(state.display,legacy.effects[key].display);
  for(const copy of [effect.clone(),song.effects.clone()[key],song.clone().effects[key]]){
   assert.deepEqual(effectStateOf(copy).display,state.display);assert.equal('display' in copy,false);
   copy.width=effect.width===0?255:0;assert.notEqual(copy.width,effect.width);
  }
 }
 const {delay,reverb,modFx}=song.effects;
 assert.equal(api.display.hex(delay.timeLeft)+':'+api.display.hex(delay.timeRight),legacy.effects.delay.display.time);
 assert.equal(api.display.hex(reverb.decay)+':'+api.display.hex(reverb.shimmer),legacy.effects.reverb.display.decayShimmer);
 assert.equal(typeText(modFx.type),legacy.effects.modFx.display.type);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
for(const [range,code] of [['6.5.x',3],['6.5.x',255],['6.6.x',255]])test(`${range} unknown Effects type ${code} retains numeric-only formatting through copies and replacement`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0x1a5da]=code;
 const song=api.readSong(bytes),effect=song.effects.modFx;
 for(const copy of [effect,effect.clone(),song.clone().effects.modFx]){
  assert.equal(copy.type.value,code);assert.equal(copy.type.label,undefined);
  assert.equal(typeText(copy.type),api.display.hex(code));assert.throws(()=>{copy.type=code},api.M8ValidationError);
 }
 song.effects.modFx=effect;assert.notEqual(song.effects.modFx,effect);assert.equal(typeText(song.effects.modFx.type),api.display.hex(code));
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
