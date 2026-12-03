'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const input=()=>({type:2,mode:0,frequency:1000,gain:1.25,q:50});
const {eqBandFromValues:hydrate,eqBandStateOf:stored}=require('../dist/src/models');
test('EQ bands derive gain units and displays from numeric inputs',()=>{
 for(const gain of [-40,-1.13,-0.01,0,0.07,1.13,10.5,40]){
  const band=new api.EQBand({...input(),gain});
  assert.equal(band.gain,gain);assert.equal(stored(band).gainHundredths,Math.round(gain*100));
  assert.equal(band.type.id,'bell');assert.equal(stored(band).display.frequency,'1000');
  assert.equal(stored(band).display.gain,`${gain<0?'-':''}${Math.floor(Math.abs(gain)).toString().padStart(2,'0')}.${(Math.abs(Math.round(gain*100))%100).toString().padStart(2,'0')}`);
 }
 assert.equal(api.EQBand.resolveType('BELL').value,2);assert.equal(api.EQBand.resolveMode('SIDE').value,2);
});
test('public EQ options reject duplicate fields, unknown enums and invalid numbers',()=>{
 for(const [field,values] of Object.entries({gain:[-40.01,40.01,-327.68,327.67,0.001,NaN,Infinity,'1',null,undefined],frequency:[-1,65536,1.5,NaN,null,'1000'],q:[-1,256,0.5,null,'1'],type:[7,31,32,-1,0.5,null,'BELL',api.EQBand.resolveType(2)],mode:[5,7,8,-1,0.5,null,'STEREO']}))
  for(const value of values)assert.throws(()=>new api.EQBand({...input(),[field]:value}),api.M8ValidationError);
 for(const field of ['gainHundredths','display','raw'])assert.throws(()=>new api.EQBand({...input(),[field]:field==='gainHundredths'?125:{}}),api.M8ValidationError);
 assert.throws(()=>new api.EQ({lowBand:input(),midBand:input(),highBand:{...input(),gain:0.001}}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).startsWith('EQ.highBand.gain'));
});
test('EQ and EQBand copy construction owns independent state',()=>{
 const options=input(),band=new api.EQBand(options);options.gain=99;
 const eq=new api.EQ({lowBand:band,midBand:band,highBand:input()});
 assert.notEqual(eq.lowBand,band);assert.notEqual(eq.lowBand,eq.midBand);
 for(const copy of [eq.clone(),new api.EQ(eq)]){
  assert.deepEqual(copy,eq);for(const key of ['lowBand','midBand','highBand'])assert.notEqual(copy[key],eq[key]);
 }
 band.gain=3;assert.equal(band.gain,3);assert.equal(eq.lowBand.gain,1.25);
 assert.equal('gainHundredths' in band,false);assert.equal('display' in band,false);
 eq.lowBand=band;assert.notEqual(eq.lowBand,band);assert.equal(eq.lowBand.gain,3);assert.equal(band.gain,3);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} unknown EQ codes and signed storage boundaries survive reads and copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
 bytes[0x1b65e]=255;bytes.writeInt16LE(-32768,0x1b661);
 const song=api.readSong(bytes),eq=song.mixer.eq,band=eq.lowBand;
 assert.equal(band.type.value,31);assert.equal(band.mode.value,7);assert.equal(stored(band).gainHundredths,-32768);
 for(const copy of [band.clone(),new api.EQBand(band),eq.clone().lowBand,song.clone().mixer.eq.lowBand])assert.deepEqual(copy,band);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
 assert.throws(()=>new api.EQBand({...input(),type:31}),api.M8ValidationError);
 const copy=hydrate({...stored(band),display:{...stored(band).display,gain:'WRONG'}});assert.equal(stored(copy).display.gain,'-327.68');
 assert.equal(api.eqBandFromValues,undefined);
});

test('decimal gain setters validate atomically and preserve unrelated fields',()=>{
 const band=new api.EQBand(input());
 for(const gain of [13,0.75,-0.01,0.07,1.13,-40,40,0]){
  const before=stored(band);band.gain=gain;
  assert.equal(band.gain,gain);assert.equal(stored(band).gainHundredths,Math.round(gain*100));
  for(const key of ['type','mode','frequency','q'])assert.deepEqual(stored(band)[key],before[key]);
 }
 for(const value of [-40.01,40.01,-327.68,327.67,0.001,0.1+0.2,NaN,Infinity,-Infinity,'0.75',null,undefined,{},true]){
  const before=stored(band);assert.throws(()=>{band.gain=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)==='EQBand.gain');assert.deepEqual(stored(band),before);
 }
});
for(const range of ['6.5.x','6.6.x'])test(`${range} gain edits survive Song cloning without editing provenance or unknown codes`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0x1b65e]=255;
 const song=api.readSong(bytes),band=song.mixer.eq.lowBand;
 band.gain=0.75;const copy=song.clone();assert.equal(copy.mixer.eq.lowBand.gain,0.75);
 copy.mixer.eq.lowBand.gain=13;assert.equal(band.gain,0.75);assert.equal(band.type.value,31);assert.equal(band.mode.value,7);
 song.eqs[0].lowBand.gain=-1.25;assert.equal(song.clone().eqs[0].lowBand.gain,-1.25);
 for(const owner of [song.effects.modFx,song.effects.delay,song.effects.reverb])owner.eq.midBand.gain=0.75;
 const cloned=song.clone();for(const owner of [cloned.effects.modFx,cloned.effects.delay,cloned.effects.reverb])assert.equal(owner.eq.midBand.gain,0.75);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);assert.deepEqual(Buffer.from(copy.metadata.source.bytes),bytes);
});

test('out-of-authoring-range stored gains survive hydration and copying but cannot be assigned',()=>{
 const base=stored(new api.EQBand(input()));
 for(const gainHundredths of [-32768,-4001,4001,32767]){
  const band=hydrate({...base,gainHundredths,gain:gainHundredths/100});
  assert.equal(band.clone().gain,gainHundredths/100);assert.equal(new api.EQBand(band).gain,gainHundredths/100);
  assert.throws(()=>new api.EQBand({...input(),gain:band.gain}),api.M8ValidationError);
  assert.throws(()=>{band.gain=band.gain},api.M8ValidationError);assert.equal(stored(band).gainHundredths,gainHundredths);
  band.gain=40;assert.equal(band.gain,40);
 }
});


test('EQ frequency and Q authoring enforce UI bounds without imposing gesture steps',()=>{
 for(const frequency of [20,21,14999,15000])for(const q of [1,2,98,99]){
  const band=new api.EQBand({...input(),frequency,q});assert.equal(band.frequency,frequency);assert.equal(band.q,q);
 }
 for(const [field,values] of Object.entries({frequency:[0,19,15001,65535,20.5,NaN,Infinity,-Infinity,null,undefined,'20',true,1n,Symbol('bad')],q:[0,100,255,1.5,NaN,Infinity,-Infinity,null,undefined,'1',true,1n,Symbol('bad')]}))
  for(const value of values){
   assert.throws(()=>new api.EQBand({...input(),[field]:value}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQBand.${field}`);
   assert.throws(()=>new api.EQ({lowBand:input(),midBand:{...input(),[field]:value},highBand:input()}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQ.midBand.${field}`);
  }
});
for(const range of ['6.5.x','6.6.x'])test(`${range} stored frequency and Q outliers survive Song reads, copies and gain edits`,()=>{
 for(const [frequency,q] of [[0,0],[19,100],[15001,255],[65535,255]]){
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);
  bytes.writeUInt16LE(frequency,0x1b65f);bytes[0x1b663]=q;
  const song=api.readSong(bytes),band=song.mixer.eq.lowBand;
  assert.equal(band.frequency,frequency);assert.equal(band.q,q);
  for(const copy of [band.clone(),new api.EQBand(band),song.mixer.eq.clone().lowBand,song.clone().mixer.eq.lowBand,fixtureConstruct(api.Song, song).mixer.eq.lowBand]){
   assert.equal(copy.frequency,frequency);assert.equal(copy.q,q);copy.gain=0.75;
   assert.equal(copy.frequency,frequency);assert.equal(copy.q,q);
  }
  assert.deepEqual(Buffer.from(song.clone().metadata.source.bytes),bytes);
 }
});
