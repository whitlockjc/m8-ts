const {samplerView}=require('../dist/src/sampler');
const {songView}=require('../dist/src/song');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseM8}=require('../dist/src');
const { root } = require('../scripts/source.cjs');
const bytesFor = (name, firmware='6.5.x') => fs.readFileSync(path.join(root,`fixtures/${firmware}/instruments/${name}.m8i`));
const known = (value,id,label) => ({known:true,value,id,label});
const unknown = value => ({known:false,value,id:undefined,label:undefined});

for (const firmware of ['6.5.x','6.6.x']) {
  test(`Sampler baseline ${firmware} exposes grouped settings`, () => {
    const file=parseM8(bytesFor('SAM_DEFAULT',firmware)), v=samplerView(file);
    assert.equal(v.type,'sampler'); assert.equal(v.name,'SAM_DEFAULT');
    assert.equal(v.schemaVersion,firmware==='6.5.x'?'6.0.1':'6.0.2');
    assert.deepEqual(v.parameters,{modeAmount:128,modeAmountLabel:'DETUNE',playMode:known(0,'fwd','FWD'),slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''});
    assert.equal(v.transpose,true); assert.equal(v.tableTick,1); assert.equal(v.eqIndex,null);
    assert.deepEqual(v.filter,{type:known(0,'off','OFF'),cutoff:255,resonance:0});
    assert.deepEqual(v.amplifier,{amount:0,limit:known(0,'clip','CLIP'),pan:128});
    assert.deepEqual(v.mixer,{dry:192,modFx:0,delay:0,reverb:0});
    assert.equal(v.modulators.length,4);
    assert.equal(v.raw,file.data.instrument); assert.equal(v.table.rows.length,file.data.table.rows.length);
  });
}
for (const [name,mode,id,label,modeAmount,start,loopStart,length] of [
  ['SAM_PARAMS',8,'osc_ping_pong','OSC PP',252,255,254,253],
  ['SAMS_PARAMS',11,'rep_ping_pong','REP.PP',255,254,253,252],
  ['SAMB_PARAMS',14,'bpm_ping_pong','BPM.PP',255,254,253,252],
]) {
  test(`${name} matches recorded fixture parameter changes`, () => {
    const v=samplerView(parseM8(bytesFor(name)));
    assert.equal(v.name,name);
    assert.deepEqual(v.parameters,{modeAmount,modeAmountLabel:mode===8?'DETUNE':mode===11?'STEPS':'BPM',playMode:known(mode,id,label),slice:128,start,loopStart,length,degrade:251,samplePath:'/Samples/Kick.wav'});
    assert.equal(v.transpose,name==='SAMB_PARAMS'); assert.equal(v.tableTick,2); assert.equal(v.eqIndex,127);
    assert.deepEqual(v.filter,{type:known(7,'zdf_highpass','ZDF HP'),cutoff:250,resonance:249});
    assert.equal(v.amplifier.amount,248); assert.equal(v.amplifier.limit.label,'POST:W3'); assert.equal(v.amplifier.pan,247);
    assert.deepEqual(v.mixer,{dry:246,modFx:245,delay:244,reverb:243});
  });
}
test('Sampler modulation fixture and contextual destination use owning instrument', () => {
  const v=samplerView(parseM8(bytesFor('SAM_MODS_A')));
  assert.deepEqual(v.modulators[0],{type:'tracking',destination:known(13,'mod_binv','MOD BINV'),amount:254,parameters:{source:known(2,'velocity_take','VEL.TAKE'),lowestValue:127,highestValue:126}});
  const bytes=bytesFor('SAM_DEFAULT'); bytes[0x4d]=3;
  assert.deepEqual(samplerView(parseM8(bytes)).modulators[0].destination,known(3,'loop_start','LOOP ST'));
});
test('Sampler unknown codes and path trailing bytes are preserved', () => {
  const bytes=bytesFor('SAM_PARAMS');
  bytes[0x20]=254; bytes[0x26]=8; bytes[0x2a]=254; bytes[0x4d]=15;
  bytes[0x65+'/Samples/Kick.wav'.length+2]=231; // after path null; deliberately not path text
  const original=Buffer.from(bytes), file=parseM8(bytes), v=samplerView(file);
  assert.deepEqual(v.parameters.playMode,unknown(254)); assert.ok(Object.isFrozen(v.parameters.playMode));
  assert.deepEqual(v.filter.type,unknown(8)); assert.deepEqual(v.amplifier.limit,unknown(254));
  assert.deepEqual(v.modulators[0].destination,unknown(15));
  assert.equal(v.parameters.samplePath,'/Samples/Kick.wav');
  assert.equal(v.raw.body.samplePath.trailing[1],231);
  assert.deepEqual(Buffer.from(file.bytes),original);
  file.data.instrument.body.params.playMode=0;
  assert.equal(v.parameters.playMode.value,254);
});
test('Sampler rejects another instrument or file kind', () => {
  assert.throws(()=>samplerView(parseM8(bytesFor('HYP_DEFAULT'))),/requires a parsed Sampler/);
  assert.throws(()=>samplerView({kind:'scale'}),/requires a parsed Sampler/);
});

for(const firmware of ['6.5.x','6.6.x'])test(`Sampler mode display boundaries and snapshots ${firmware}`,()=>{
 const file=parseM8(bytesFor('SAM_DEFAULT',firmware));
 for(let mode=0;mode<256;mode++){
  file.data.instrument.body.params.playMode=mode;
  for(const value of [0,1,15,16,128,255]){
   file.data.instrument.body.params.modeValue=value;
   const v=samplerView(file);
   assert.equal(v.parameters.modeAmount,value);
   assert.equal(v.parameters.modeAmountLabel,mode<=8?'DETUNE':mode<=11?'STEPS':mode<=14?'BPM':null);
  }
 }
 const snapshot=samplerView(file);
 file.data.instrument.body.params.playMode=0;
 file.data.instrument.body.params.modeValue=0;
 assert.equal(snapshot.parameters.modeAmountLabel,null);
 assert.equal(snapshot.parameters.modeAmount,255);
 assert.deepEqual(Buffer.from(file.bytes),bytesFor('SAM_DEFAULT',firmware));
});
test('embedded Sampler uses the same mode display as standalone fixtures',()=>{

 const song=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/DEFAULT.m8s')));
 for(const name of ['SAM_PARAMS','SAMS_PARAMS','SAMB_PARAMS']){
  const instrument=parseM8(bytesFor(name));
  song.data.instruments[0]=instrument.data.instrument;
  assert.deepEqual(songView(song).instruments[0].parameters,samplerView(instrument).parameters);
 }
});
