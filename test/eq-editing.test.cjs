'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{eqBandStateOf:state}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const band=()=>new api.EQBand({type:0,mode:0,frequency:1000,gain:0,q:50});
const load=(version,name='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${version}/songs/${name}.m8s`));
test('EQ enums accept every known catalog code and reject all other storage codes atomically',()=>{
 const b=band();
 for(const [field,resolver,max] of [['type',api.EQBand.resolveType,31],['mode',api.EQBand.resolveMode,7]]){
  for(let value=0;value<=max;value++){
   const before=state(b),resolved=resolver(value);
   if(resolved.known){b[field]=value;assert.deepEqual(b[field],resolved);assert.equal(state(b).display[field],resolved.label);}
   else {assert.throws(()=>{b[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQBand.${field}`);assert.equal(state(b),before);}
  }
  for(const value of [-1,max+1,255,0.5,NaN,Infinity,null,undefined,'0','BELL',true,{},b[field],1n,Symbol()]){
   const before=state(b);assert.throws(()=>{b[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQBand.${field}`);assert.equal(state(b),before);
  }
 }
 b.type=api.EQBand.resolveType('BELL').value;b.mode=api.EQBand.resolveMode('STEREO').value;
 assert.equal(b.type.label,'BELL');assert.equal(b.mode.label,'STEREO');
});
test('frequency/Q enforce authoring limits, not storage limits or UI gesture increments',()=>{
 const b=band();
 for(const value of [20,21,1001,14999,15000]){b.frequency=value;assert.equal(b.frequency,value);assert.equal(state(b).display.frequency,String(value));}
 for(let value=1;value<=99;value++){b.q=value;assert.equal(b.q,value);assert.equal(state(b).display.q,String(value).padStart(2,'0'));}
 for(const [field,values] of [['frequency',[0,19,15001,65535,20.5]],['q',[0,100,255,1.5]]]){
  for(const value of [...values,NaN,Infinity,-Infinity,null,undefined,'20',true,{},[],1n,Symbol()]){
   const before=state(b);assert.throws(()=>{b[field]=value},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`EQBand.${field}`);assert.equal(state(b),before);
  }
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} each edit preserves all unrelated stored outliers and independent copies`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);
 raw[0x1b65e]=255;raw.writeUInt16LE(65535,0x1b65f);raw.writeInt16LE(-32768,0x1b661);raw[0x1b663]=255;
 const song=api.readSong(raw),original=song.mixer.eq.lowBand,stored=state(original);
 for(const [field,value] of [['type',0],['mode',0],['frequency',1001],['q',25],['gain',0.75]]){
  const edited=original.clone();edited[field]=value;
  for(const other of ['type','mode','frequency','q','gain','gainHundredths'].filter(k=>k!==field&&!(field==='gain'&&k==='gainHundredths')))
   assert.deepEqual(state(edited)[other],stored[other]);
  assert.deepEqual(state(edited.clone()),state(edited));assert.deepEqual(state(new api.EQBand(edited)),state(edited));
 }
 assert.equal(state(original),stored);
 original.type=0;original.mode=0;original.frequency=1001;original.q=25;
 const copy=song.clone();assert.deepEqual(state(copy.mixer.eq.lowBand),state(original));
 copy.mixer.eq.lowBand.frequency=2001;copy.mixer.eq.lowBand.q=1;
 assert.equal(original.frequency,1001);assert.equal(original.q,25);assert.equal(original.gain,-327.68);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),raw);assert.deepEqual(Buffer.from(copy.metadata.source.bytes),raw);
});
test('instrument and global EQ fixtures reproduce their reviewed values through setters',()=>{
 const cases=[['EQS',s=>[s.eqs[0],s.eqs[127]]],['MIX_EQ',s=>[s.mixer.eq]],['MODFX_EQ',s=>[s.effects.modFx.eq]],['DELAY_EQ',s=>[s.effects.delay.eq]],['REVERB_EQ',s=>[s.effects.reverb.eq]]];
 for(const [name,select] of cases)for(const eq of select(load('6.5.x',name)))for(const key of ['lowBand','midBand','highBand']){
  const expected=eq[key],actual=band();actual.type=expected.type.value;actual.mode=expected.mode.value;
  actual.frequency=expected.frequency;actual.q=expected.q;actual.gain=expected.gain;
  assert.deepEqual(state(actual),state(expected));
 }
});
for(const version of ['6.5.x','6.6.x'])test(`${version} editing every EQ owner survives Song cloning without sharing`,()=>{
 const song=load(version),select=s=>[...s.eqs,s.mixer.eq,s.effects.modFx.eq,s.effects.delay.eq,s.effects.reverb.eq];
 for(const eq of select(song))for(const key of ['lowBand','midBand','highBand']){
  eq[key].type=api.EQBand.resolveType('BELL').value;eq[key].mode=api.EQBand.resolveMode('STEREO').value;eq[key].frequency=1001;eq[key].q=25;
 }
 const copy=song.clone(),originals=select(song),copies=select(copy);
 copies.forEach((eq,i)=>{for(const key of ['lowBand','midBand','highBand']){assert.deepEqual(state(eq[key]),state(originals[i][key]));eq[key].frequency=2001;assert.equal(originals[i][key].frequency,1001);}});
});
