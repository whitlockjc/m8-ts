'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(version,prefix)=>fs.readFileSync(`${root}/fixtures/${version}/instruments/${prefix}_DEFAULT.m8i`);
const levels=m=>[m.dry,m.modFx,m.delay,m.reverb];
for(const version of ['6.5.x','6.6.x'])for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT'])test(`${version} ${prefix} mixer replacement copies all levels and rejects invalid inputs atomically`,()=>{
 const target=api.readInstrument(bytes(version,prefix)),prior=target.mixer;
 const source=new api.MixerParameters({dry:255,modFx:0,delay:128,reverb:254});
 const keys=['metadata','parameters','filter','amplifier','table','modulators','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]);
 target.mixer=source;const installed=target.mixer;
 assert.notEqual(installed,source);assert.notEqual(installed,prior);assert.deepEqual(levels(installed),[255,0,128,254]);
 for(const key of ['dry','modFx','delay','reverb']){source[key]=1;prior[key]=2}
 assert.deepEqual(levels(installed),[255,0,128,254]);installed.delay=3;assert.equal(source.delay,1);
 target.mixer=installed;assert.notEqual(target.mixer,installed);assert.deepEqual(levels(target.mixer),levels(installed));
 for(const value of [null,undefined,{},[],true,1,'mixer',{dry:0,modFx:0,delay:0,reverb:0},target.amplifier,Object.create(api.MixerParameters.prototype)]){
  const current=target.mixer;assert.throws(()=>{target.mixer=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`${target.constructor.name}.mixer`);
  assert.equal(target.mixer,current);assert.deepEqual(levels(current),[255,0,3,254]);
 }
 for(const key of ['dry','modFx','delay','reverb'])for(const value of [-1,256,0.5,NaN,'0',null]){
  const before=levels(target.mixer);assert.throws(()=>{target.mixer[key]=value},api.M8ValidationError);assert.deepEqual(levels(target.mixer),before);
 }
 for(const copy of [target.clone(),new target.constructor(target)]){
  assert.notEqual(copy.mixer,target.mixer);assert.deepEqual(levels(copy.mixer),levels(target.mixer));copy.mixer.dry=0;assert.equal(target.mixer.dry,255);
 }
 keys.forEach((k,i)=>assert.equal(target[k],before[i]));
});
for(const version of ['6.5.x','6.6.x'])test(`${version} embedded mixer replacement survives independent Song copies`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(raw);
 const target=song.setInstrument(0,api.readInstrument(bytes(version,'WAV'))),table=target.table,bank=song.tables,mappings=song.midiMappings;
 const source=new api.MixerParameters({dry:0,modFx:255,delay:0,reverb:255});target.mixer=source;
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)]){
  const mixer=copy.instruments[0].mixer;assert.notEqual(mixer,target.mixer);assert.deepEqual(levels(mixer),[0,255,0,255]);mixer.dry=255;assert.equal(target.mixer.dry,0);
 }
 assert.equal(target.table,table);assert.equal(song.tables,bank);assert.equal(song.midiMappings,mappings);assert.deepEqual(Buffer.from(song.metadata.source.bytes),raw);
});
test('NONE and MIDI Out mixers remain read-only null',()=>{
 const source=new api.MixerParameters({dry:0,modFx:0,delay:0,reverb:0});
 for(const target of [fixtureConstruct(api.None, {name:'NONE'}),api.readInstrument(bytes('6.5.x','MID'))]){
  for(const value of [source,null,{}])assert.throws(()=>{target.mixer=value},TypeError);
  assert.equal(target.mixer,null);
 }
});
