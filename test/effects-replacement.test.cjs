'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {eqBandStateOf:state}=require('../dist/src/models');
const read=version=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`));
const entries=[['modFx',api.ModFX,'depth'],['delay',api.Delay,'feedback'],['reverb',api.Reverb,'decay']];
for(const version of ['6.5.x','6.6.x'])test(`${version} replacement copies controls/EQs and rejects invalid inputs atomically`,()=>{
 const song=read(version),effects=song.effects;
 for(const [key,Type,control] of entries){
  const prior=effects[key],source=prior.clone(),others=entries.filter(([k])=>k!==key).map(([k])=>effects[k]);
  source[control]=123;effects[key]=source;
  const installed=effects[key];assert.notEqual(installed,source);assert.notEqual(installed,prior);
  assert.equal(installed[control],123);assert.notEqual(installed.eq,source.eq);assert.notEqual(installed.eq.lowBand,source.eq.lowBand);
  source[control]=124;source.eq.lowBand.gain=1;assert.equal(installed[control],123);assert.notEqual(installed.eq.lowBand.gain,1);
  prior[control]=125;assert.equal(installed[control],123);
  effects[key]=installed;assert.notEqual(effects[key],installed);assert.deepEqual(effects[key],installed);
  const current=effects[key];
  for(const value of [null,undefined,{},[],1,'effect',true,Object.create(Type.prototype),...entries.filter(([k])=>k!==key).map(([k])=>effects[k])]){
   assert.throws(()=>{effects[key]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`Effects.${key}`);
   assert.equal(effects[key],current);
  }
  entries.filter(([k])=>k!==key).forEach(([k],i)=>assert.equal(effects[k],others[i]));
 }
 const copy=song.clone();assert.notEqual(copy.effects,effects);assert.deepEqual(copy.effects,effects);
 for(const [key] of entries){assert.notEqual(copy.effects[key],effects[key]);assert.notEqual(copy.effects[key].eq.lowBand,effects[key].eq.lowBand);}
 assert.equal(song.effects,effects);
});
test('ModFX replacement rejects cross-schema copying in both directions even for shared type zero',()=>{
 const old=read('6.5.x').effects,modern=read('6.6.x').effects;
 old.modFx.type=0;modern.modFx.type=0;
 for(const [target,source] of [[old,modern],[modern,old]]){
  const before=target.modFx;
  assert.throws(()=>{target.modFx=source.modFx},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='Effects.modFx');
  assert.equal(target.modFx,before);
  target.modFx=before;assert.deepEqual(target.modFx,before);
 }
 old.delay=modern.delay;modern.reverb=old.reverb;
 assert.notEqual(old.delay,modern.delay);assert.notEqual(modern.reverb,old.reverb);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} stored EQ outliers survive effect assignment and Song cloning`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
 bytes[0x1a5da]=255;
 bytes[0x1b65e]=255;bytes.writeUInt16LE(65535,0x1b65f);bytes.writeInt16LE(-32768,0x1b661);bytes[0x1b663]=255;
 const song=api.readSong(bytes),effects=song.effects,outlier=song.mixer.eq;
 for(const [key] of entries){
  const source=effects[key].clone();source.eq=outlier;effects[key]=source;
  assert.deepEqual(state(effects[key].eq.lowBand),state(outlier.lowBand));
  assert.notEqual(effects[key].eq.lowBand,source.eq.lowBand);
 }
 assert.equal(effects.modFx.type.value,255);assert.equal(effects.modFx.type.known,false);
 const copy=song.clone();assert.equal(copy.effects.modFx.type.value,255);
 assert.throws(()=>{effects.modFx.type=255},api.M8ValidationError);
 for(const [key] of entries)assert.deepEqual(state(copy.effects[key].eq.lowBand),state(outlier.lowBand));
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
