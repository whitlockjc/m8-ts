'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const {songView}=require('../dist/src/song');const {effectsFromValues}=require('../dist/src/models');
const bytes=(range,name)=>fs.readFileSync(`${root}/fixtures/${range}/songs/${name}.m8s`);
const numeric=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=='display'&&k!=='eq').map(([k,v])=>[k,k==='type'?v.value:v]));
const plain=v=>JSON.parse(JSON.stringify(v));
for(const [range,name] of [['6.5.x','DEFAULT'],['6.5.x','EFFECTS'],['6.6.x','DEFAULT'],['6.6.x','MODFX_COMB']])test(`${range} ${name} Effects construction and presentation`,()=>{
 const b=bytes(range,name),song=api.readSong(b),legacy=songView(api.parseM8(b));
 const options=Object.fromEntries(['modFx','delay','reverb'].map(k=>[k,{...numeric(song.effects[k]),eq:song.effects[k].eq}]));
 const authored=new api.Effects(options,{schemaVersion:song.metadata.schemaVersion});
 for(const [key,Effect] of [['modFx',api.ModFX],['delay',api.Delay],['reverb',api.Reverb]]){
  const effect=authored[key];assert.ok(effect instanceof Effect);assert.equal('parameters' in effect,false);
  const {raw,display,...old}=legacy.effects[key];assert.deepEqual(plain(Object.fromEntries(Object.entries(effect).filter(([key])=>key!=='eq'))),plain(old));
  assert.notEqual(effect,song.effects[key]);assert.notEqual(effect.eq,song.effects[key].eq);
  assert.equal('display' in effect,false);
  const copy=effect.clone();assert.deepEqual(copy,effect);assert.notEqual(copy,effect);assert.notEqual(copy.eq.lowBand,effect.eq.lowBand);
  assert.throws(()=>{effect.parameters={}},TypeError);
  copy.eq.lowBand.gain=1;assert.notEqual(copy.eq.lowBand.gain,effect.eq.lowBand.gain);
 }
 assert.deepEqual(authored,song.effects);assert.deepEqual(new api.Effects(authored),authored);
 const {scale,key,metadata:_sourceMetadata,...values}=song;assert.deepEqual(fixtureConstruct(api.Song, {...values,key:key.value,effects:authored}).effects,authored);
 assert.deepEqual(song.clone().effects,song.effects);assert.deepEqual(song.metadata.source.bytes,new Uint8Array(b));
});
test('ModFX authoring requires explicit schema and version-appropriate choices',()=>{
 const eq=api.readSong(bytes('6.6.x','DEFAULT')).effects.modFx.eq;
 const v={type:3,depth:0,frequency:0,width:0,reverbSend:0,eq};
 assert.throws(()=>new api.ModFX(v),api.M8ValidationError);
 for(const version of ['6.6.x','6.6.3','bogus',null])assert.throws(()=>new api.ModFX(v,{schemaVersion: version}),api.M8ValidationError);
 assert.throws(()=>new api.ModFX(v,{schemaVersion: '6.5.0'}),api.M8ValidationError);
 const modern=new api.ModFX(v,{schemaVersion: '6.6.2'});assert.equal(modern.type.label,'COMB');
 assert.equal(api.ModFX.resolveType(3,{schemaVersion:'6.5.0'}).known,false);
 assert.equal(api.ModFX.resolveType('COMB',{schemaVersion:'6.6.2'}).value,3);
 assert.throws(()=>api.ModFX.resolveType('COMB',{schemaVersion:'6.5.0'}),api.M8ValidationError);
 assert.throws(()=>new api.ModFX(modern,{schemaVersion: '6.5.0'}),api.M8ValidationError);
 assert.equal(new api.ModFX(modern).type.label,'COMB');

});
test('all parameter inputs reject invalid values and caller-supplied display',()=>{
 const definitions=[['ModFX',{type:0,depth:0,frequency:0,width:0,reverbSend:0},'6.6.2'],['Delay',{timeLeft:0,timeRight:0,feedback:0,width:0,reverbSend:0}],['Reverb',{roomSize:0,decay:0,shimmer:0,depth:0,frequency:0,width:0}]];
 const eq=api.readSong(bytes('6.6.x','DEFAULT')).effects.delay.eq;
 for(const [name,controls,version] of definitions){
  const options={...controls,eq};
  for(const key of Object.keys(controls))for(const bad of [-1,256,1.5,NaN,Infinity,'1',null])assert.throws(()=>new api[name]({...options,[key]:bad},version?{schemaVersion:version}:undefined),api.M8ValidationError);
  assert.throws(()=>new api[name]({...options,display:{}},version?{schemaVersion:version}:undefined),api.M8ValidationError);
  assert.throws(()=>new api[name]({parameters:controls,eq},version?{schemaVersion:version}:undefined),api.M8ValidationError);
  assert.throws(()=>new api[name]({...options,eq:null},version?{schemaVersion:version}:undefined),api.M8ValidationError);
  const p=new api[name](options,version?{schemaVersion:version}:undefined);assert.deepEqual(p.clone(),p);assert.notEqual(p.clone(),p);
  p.width=1;assert.equal(p.width,1);
 }
});
test('unknown types retain their original schema context through all copy paths',()=>{
 for(const [range,code] of [['6.5.x',3],['6.5.x',255],['6.6.x',255]]){
  const b=bytes(range,'DEFAULT'),parsed=api.parseM8(b);parsed.data.effectsAndScope.modFxType=code;
  const old=songView(parsed),state={modFx:{...old.effects.modFx,eq:old.eqs.modFx},delay:{...old.effects.delay,eq:old.eqs.delay},reverb:{...old.effects.reverb,eq:old.eqs.reverb}};
  const effect=effectsFromValues(state,parsed.schemaVersion);
  for(const copy of [effect,effect.clone(),new api.Effects(effect)]){
   assert.equal(copy.modFx.type.value,code);assert.equal(copy.modFx.type.known,false);
   assert.equal(copy.modFx.resolveType(3).known,range==='6.6.x');
  }
  assert.throws(()=>new api.ModFX({...numeric(effect.modFx),eq:effect.modFx.eq},{schemaVersion:parsed.schemaVersion}),api.M8ValidationError);
  const song=api.readSong(b),{scale,key,metadata:_sourceMetadata,...rest}=song;
  const parent=fixtureConstruct(api.Song, {...rest,key:key.value,effects:effect});
  assert.equal(parent.clone().effects.modFx.type.known,false);
  assert.equal(fixtureConstruct(api.Song, parent).effects.modFx.resolveType(3).known,range==='6.6.x');
 }
});

test('flat effect constructors consume caller controls once',()=>{
 const eq=api.readSong(bytes('6.6.x','DEFAULT')).effects.delay.eq;
 let reads=0;
 const delay=new api.Delay({timeLeft:0,timeRight:0,get feedback(){return ++reads===1?127:999;},width:0,reverbSend:0,eq});
 assert.equal(reads,1);assert.equal(delay.feedback,127);assert.notEqual(delay.eq,eq);
});
