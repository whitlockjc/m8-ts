'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{eqBandStateOf}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const bytes=version=>fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
const bands=['lowBand','midBand','highBand'];
const state=eq=>bands.map(k=>eqBandStateOf(eq[k]));
const owners=s=>[s.mixer,s.effects.modFx,s.effects.delay,s.effects.reverb];
for(const version of ['6.5.x','6.6.x'])test(`${version} global EQ assignment owns copies and isolates unrelated state`,()=>{
 const song=api.readSong(bytes(version)),source=song.metadata.source.bytes,bank=song.eqs;
 const input=api.readSong(fs.readFileSync(`${root}/fixtures/6.5.x/songs/EQS.m8s`)).eqs[0];
 for(const owner of owners(song)){
  const previous=owner.eq,others=owners(song).map(x=>x.eq),controls=Object.fromEntries(Object.entries(owner).filter(([k])=>k!=='eq'));
  owner.eq=input;const installed=owner.eq;
  assert.notEqual(installed,input);assert.notEqual(installed,previous);assert.deepEqual(state(installed),state(input));
  for(const band of bands)assert.notEqual(installed[band],input[band]);
  installed.lowBand.gain=0.75;assert.notEqual(input.lowBand.gain,0.75);
  assert.deepEqual(Object.fromEntries(Object.entries(owner).filter(([k])=>k!=='eq')),controls);
  owners(song).forEach((x,i)=>{if(x!==owner)assert.equal(x.eq,others[i]);});
  const prior=owner.eq;owner.eq=prior;assert.notEqual(owner.eq,prior);assert.deepEqual(state(owner.eq),state(prior));
  prior.lowBand.gain=1;assert.equal(owner.eq.lowBand.gain,0.75);
  const clone=owner.clone();assert.notEqual(clone.eq,owner.eq);clone.eq.lowBand.gain=2;assert.equal(owner.eq.lowBand.gain,0.75);
 }
 assert.equal(song.eqs,bank);assert.deepEqual(song.metadata.source.bytes,source);
 const copy=song.clone();owners(copy).forEach((owner,i)=>{assert.notEqual(owner.eq,owners(song)[i].eq);assert.deepEqual(state(owner.eq),state(owners(song)[i].eq));});
});
test('all global EQ setters reject invalid JavaScript inputs atomically',()=>{
 const song=api.readSong(bytes('6.6.x'));
 for(const owner of owners(song)){
  const eq=owner.eq,before=state(eq);
  for(const value of [null,undefined,0,'EQ',{},[],{lowBand:eq.lowBand,midBand:eq.midBand,highBand:eq.highBand},eq.lowBand,Object.create(api.EQ.prototype)]){
   assert.throws(()=>{owner.eq=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`${owner.constructor.name}.eq`);
   assert.equal(owner.eq,eq);assert.deepEqual(state(owner.eq),before);
  }
  assert.throws(()=>{delete owner.eq},TypeError);
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} unknown EQ codes and stored numeric outliers survive assignment and copies`,()=>{
 const raw=bytes(version);
 for(let i=0;i<3;i++){const offset=0x1b65e+i*6;raw[offset]=255;raw.writeUInt16LE(i===0?65535:0,offset+1);raw.writeInt16LE(i===0?-32768:32767,offset+3);raw[offset+5]=i===0?255:0;}
 const source=api.readSong(raw),input=source.mixer.eq,song=api.readSong(bytes(version)),expected=state(input);
 for(const owner of owners(song)){
  owner.eq=input;assert.deepEqual(state(owner.eq),expected);
  assert.deepEqual(state(owner.clone().eq),expected);
  assert.throws(()=>{owner.eq.lowBand.frequency=65535},api.M8ValidationError);
 }
 for(const copy of [song.clone(),fixtureConstruct(api.Song, song)])owners(copy).forEach(owner=>assert.deepEqual(state(owner.eq),expected));
 assert.deepEqual(Buffer.from(source.metadata.source.bytes),raw);
});
