'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{eqBandStateOf}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const bytes=(version,name='DEFAULT')=>fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`);
const load=(version,name)=>api.readSong(bytes(version,name));
const bands=['lowBand','midBand','highBand'];
const state=eq=>bands.map(key=>eqBandStateOf(eq[key]));
for(const version of ['6.5.x','6.6.x'])test(`${version} EQ replacement owns every band and leaves references and other resources unchanged`,()=>{
 const song=load(version),fixture=load('6.5.x','EQS'),old=song.eqs.slice(),source=song.metadata.source.bytes;
 const resources=['instruments','midiMappings','scales','grooves','tables','phrases','chains','rows','mixer','effects','midiSettings'];
 const before=resources.map(key=>song[key]),references=song.instruments.map(x=>x.eqIndex);
 for(const index of [0,127]){
  const input=fixture.eqs[index],installed=song.setEQ(index,input);
  assert.equal(song.eqs[index],installed);assert.notEqual(installed,input);assert.deepEqual(state(installed),state(input));
  for(const key of bands){assert.notEqual(installed[key],input[key]);installed[key].gain=0.75;assert.notEqual(input[key].gain,0.75);}
  assert.notEqual(installed.lowBand,installed.midBand);assert.notEqual(installed.midBand,installed.highBand);
  const copy=song.clone();assert.deepEqual(state(copy.eqs[index]),state(installed));
  for(const key of bands){copy.eqs[index][key].gain=1.25;assert.equal(installed[key].gain,0.75);}
 }
 for(let i=1;i<127;i++)assert.equal(song.eqs[i],old[i]);assert.equal(old.length,128);assert.notEqual(song.eqs[0],old[0]);
 resources.forEach((key,i)=>assert.equal(song[key],before[i]));assert.deepEqual(song.instruments.map(x=>x.eqIndex),references);
 assert.deepEqual(song.metadata.source.bytes,source);
 assert.throws(()=>{song.eqs[0]=fixture.eqs[0]},TypeError);assert.throws(()=>song.eqs.push(fixture.eqs[0]),TypeError);
 assert.throws(()=>{song.eqs.length=0},TypeError);assert.throws(()=>{song.eqs=[]},TypeError);
});
test('invalid JavaScript inputs reject atomically and same-slot input is independently copied',()=>{
 const song=load('6.5.x'),input=song.eqs[0],bank=song.eqs;
 for(const index of [-1,128,0.5,NaN,Infinity,null,undefined,'0',true,1n,Symbol()])
  assert.throws(()=>song.setEQ(index,input),api.M8ValidationError);
 for(const value of [null,undefined,{},[],{...input},Object.create(api.EQ.prototype),song.scales[0]])
  assert.throws(()=>song.setEQ(0,value),api.M8ValidationError);
 assert.equal(song.eqs,bank);
 const copy=song.setEQ(0,input);assert.notEqual(copy,input);assert.deepEqual(state(copy),state(input));
 for(const key of bands)assert.notEqual(copy[key],input[key]);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} read EQ outliers survive replacement, gain editing and Song cloning`,()=>{
 const raw=bytes(version);
 // Mixer EQ offsets already exercised by EQ construction tests; mutate in memory only.
 for(let i=0;i<3;i++){
  const offset=0x1b65e+i*6;raw[offset]=255;raw.writeUInt16LE(i===0?65535:0,offset+1);
  raw.writeInt16LE(i===0?-32768:32767,offset+3);raw[offset+5]=i===0?255:0;
 }
 const source=api.readSong(raw),input=source.mixer.eq,song=load(version),installed=song.setEQ(127,input);
 assert.deepEqual(state(installed),state(input));
 for(const copy of [installed.clone(),song.clone().eqs[127],fixtureConstruct(api.Song, song).eqs[127]]){
  assert.deepEqual(state(copy),state(input));
  for(const key of bands){
   assert.equal(copy[key].type.value,31);assert.equal(copy[key].mode.value,7);
   assert.throws(()=>{copy[key].gain=copy[key].gain},api.M8ValidationError);
   const before=eqBandStateOf(copy[key]);copy[key].gain=0.75;
   for(const field of ['type','mode','frequency','q'])assert.deepEqual(eqBandStateOf(copy[key])[field],before[field]);
  }
 }
 assert.deepEqual(state(installed),state(input));assert.deepEqual(Buffer.from(source.metadata.source.bytes),raw);
});
test('reviewed global EQ fixtures can be copied into instrument banks without sharing bands',()=>{
 const song=load('6.6.x');
 for(const [name,select] of [['MIX_EQ',s=>s.mixer.eq],['MODFX_EQ',s=>s.effects.modFx.eq],['DELAY_EQ',s=>s.effects.delay.eq],['REVERB_EQ',s=>s.effects.reverb.eq]]){
  const input=select(load('6.5.x',name)),copy=song.setEQ(0,input);
  assert.deepEqual(state(copy),state(input));for(const key of bands)assert.notEqual(copy[key],input[key]);
 }
});
