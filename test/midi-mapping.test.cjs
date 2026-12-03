const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name='MIDI_MAPPING',range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
test('MIDI_MAPPING captured rows match destination and column formatting',()=>{
 const f=read(),bytes=Buffer.from(f.bytes),m=songView(f).midiMappings;
 assert.equal(m.length,128);assert.ok(m.slice(4).every(v=>v===null));
 const expected=[['I00:SIZE','instrument',0,4,'size','000','10→FF'],['M00:MIX VOL','mixer',0,0,'mix_volume','127','20→FE'],['QMX:MID Q','eq',128,7,'mid_q','T:X','30→FD'],['X09:REV SIZE','effects',0,9,'reverb_size','T:Y','40→FC']];
 expected.forEach(([label,group,index,value,id,control,range],i)=>{
  const row=m[i];assert.equal(row.channel,i+1);assert.equal(row.destination.label,label);
  assert.equal(row.destination.group.id,group);assert.equal(row.destination.index,index);
  assert.equal(row.destination.parameter.value,value);assert.equal(row.destination.parameter.id,id);
  assert.equal(row.display.control,control);assert.equal(row.display.range,range);assert.equal(row.display.channel,`0${i+1}`);
  assert.deepEqual(row.range,{minimum:0x10*(i+1),maximum:255-i});assert.equal(row.raw,f.data.midiMappings[i]);
 });
 assert.equal(m[0].control,0);assert.equal(m[1].control,127);
 assert.equal(m[2].control.id,'touch_x');assert.equal(m[3].control.id,'touch_y');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const range of ['6.5.x','6.6.x'])test(`MIDI empty slots and raw data survive ${range}`,()=>{
 const f=read('DEFAULT',range);assert.deepEqual(songView(f).midiMappings,Array(128).fill(null));
 f.data.midiMappings[0].destinationParameter=45;
 assert.equal(songView(f).midiMappings[0],null);assert.equal(f.data.midiMappings[0].destinationParameter,45);
});
test('MIDI labels do not borrow modulation codes or another instrument type',()=>{
 const f=read(),before=songView(f).midiMappings[0];
 f.data.midiMappings[0].destinationParameter=3;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 f.data.midiMappings[0].destinationParameter=4;
 f.data.instruments[0]=read('MIDI_MAC_A','6.6.x').data.instruments[0];
 const after=songView(f).midiMappings[0];assert.equal(after.destination.parameter.id,'timbre');
 assert.equal(after.destination.label,'I00:TIMBRE');assert.equal(before.destination.label,'I00:SIZE');
 f.data.midiMappings[0].destinationIndex=255;
 assert.equal(songView(f).midiMappings[0].destination.label,undefined);
});
test('MIDI unknown groups, parameters, targets and controls preserve codes',()=>{
 const f=read();let r=f.data.midiMappings[0];r.destinationType=254;r.destinationParameter=253;r.controlNumber=252;
 let m=songView(f).midiMappings[0];assert.equal(m.destination.group.known,false);assert.equal(m.destination.group.value,254);
 assert.equal(m.destination.parameter.value,253);assert.equal(m.destination.parameter.known,false);
 assert.equal(m.control.value,252);assert.equal(m.control.known,false);assert.equal(m.display.control,undefined);assert.equal(m.destination.label,undefined);
 for(const i of [1,2,3]){f.data.midiMappings[i].destinationIndex=255;assert.equal(songView(f).midiMappings[i].destination.label,undefined);}
});

const wavCases = [
 ['MIDI_WAV_A', [4,5,6,7,9,10,11,13,14,15,16,17], ['SIZE','MULT','WARP','SCAN','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV']],
 ['MIDI_WAV_MDA', [0x31,0x32,0x33,0x34,0x37,0x38,0x39,0x3a,0x3b,0x3d,0x3e,0x3f,0x40,0x43,0x46], ['MOD1 AMOUNT','MOD1 ATTACK','MOD1 HOLD','MOD1 DECAY','MOD2 AMOUNT','MOD2 ATTACK','MOD2 DECAY','MOD2 SUSTAIN','MOD2 REL','MOD3 AMOUNT','MOD3 PEAK','MOD3 BODY','MOD3 DECAY','MOD4 AMOUNT','MOD4 FREQ']],
 ['MIDI_WAV_MDB', [0x31,0x32,0x33,0x34,0x37,0x39,0x3a], ['MOD1 AMOUNT','MOD1 ATTACK','MOD1 HOLD','MOD1 DECAY','MOD2 AMOUNT','MOD2 LOW VAL','MOD2 HIGH VAL']],
];
for(const [fixture,codes,labels] of wavCases)test(`${fixture} every captured mapping has its contextual label`,()=>{
 const f=read(fixture,'6.6.x'),bytes=Buffer.from(f.bytes),m=songView(f).midiMappings;
 codes.forEach((code,i)=>{
  const row=m[i];assert.equal(row.destination.parameter.value,code);assert.equal(row.destination.parameter.label,labels[i]);
  assert.equal(row.destination.label,`I00:${labels[i]}`);assert.equal(row.destination.group.id,'instrument');
  assert.equal(row.destination.index,0);assert.equal(row.channel,1);assert.equal(row.control,i+4);
  assert.equal(row.display.control,String(i+4).padStart(3,'0'));assert.equal(row.display.range,'00→FF');
  assert.equal(row.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(row.destination.parameter));
 });
 assert.equal(m.length,128);assert.ok(m.slice(codes.length).every(row=>row===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('EQ mappings use the referenced EQ target and captured parameter order',()=>{
 const f=read('MIDI_WAV_EQ','6.6.x'),s=songView(f);
 const codes=[3,0,6,4,1,7,5,2,8],labels=['LOW GAIN','LOW FREQ','LOW Q','MID GAIN','MID FREQ','MID Q','HI GAIN','HI FREQ','HI Q'];
 assert.equal(s.instruments[0].eqIndex,0);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'eq');assert.equal(m.destination.index,0);
  assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);assert.equal(m.destination.label,`Q00:${labels[i]}`);
  assert.equal(m.control,i+4);assert.equal(m.channel,1);assert.equal(m.display.range,'00→FF');
 });
 assert.ok(s.midiMappings.slice(9).every(row=>row===null));
 const other=read('MIDI_EQ_01','6.6.x'),view=songView(other),m=view.midiMappings[0];
 assert.equal(view.instruments[0].eqIndex,1);assert.equal(m.destination.index,1);assert.equal(m.destination.parameter.value,7);
 assert.equal(m.destination.label,'Q01:MID Q');assert.equal(m.control,53);assert.equal(m.display.control,'053');
 assert.equal(m.channel,1);assert.equal(m.display.range,'00→FF');assert.ok(view.midiMappings.slice(1).every(row=>row===null));
 // A saved mapping keeps its own target; changing the instrument assignment is not conversion.
 other.data.instruments[0].body.eq=0;assert.equal(songView(other).midiMappings[0].destination.label,'Q01:MID Q');
});
test('modulation mappings resolve the owning instrument and type without relabeling snapshots',()=>{
 const f=read('MIDI_WAV_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 // Same stored destination 39/3A means different things for ADSR and Tracking.
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');
 assert.equal(after.midiMappings[5].destination.parameter.known,false); // 38: not captured for Tracking.
 assert.equal(after.midiMappings[8].destination.parameter.known,false); // ADSR release has no Tracking label.
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;
 assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('generalized modulation placement resolves while unsupported parameters remain unknown',()=>{
 const f=read('MIDI_WAV_MDA','6.6.x');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10; // ADSR moved to slot 1.
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 for(const code of [0,1,2,3,8,12,0x30,0x35,0x36,0x38,0x47,255]){
  const g=read('MIDI_WAV_MDB','6.6.x');g.data.midiMappings[0].destinationParameter=code;
  const m=songView(g).midiMappings[0];assert.equal(m.destination.parameter.value,code);
  assert.equal(m.destination.parameter.known,false);assert.equal(m.destination.label,undefined);
 }
});

for(const [fixture,mode,codes,labels] of [
 ['MIDI_SAM_A',0,[5,6,7,2,8,10,11,12,14,15,16,17,18],['START','LOOP ST','LENGTH','DETUNE','DEGRADE','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV']],
 ['MIDI_SAM_B',9,[2,5,6,7,8,10,11,12,14,15,16,17,18],['STEPS','START','LOOP ST','LENGTH','DEGRADE','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV']],
 ['MIDI_SAM_C',12,[2,5,6,7,8,10,11,12,14,15,16,17,18],['BPM','START','LOOP ST','LENGTH','DEGRADE','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV']],
])test(`${fixture} matches every captured main-page label`,()=>{
 const f=read(fixture,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 assert.equal(s.instruments[0].type,'sampler');assert.equal(s.instruments[0].parameters.playMode.value,mode);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.range,'00→FF');assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
  assert.equal('v' in m,false);assert.equal('v' in m.display,false);
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(13).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name, wavCase, types] of [['MIDI_SAM_MDA',wavCases[1],[0,1,2,3]],['MIDI_SAM_MDB',wavCases[2],[4,5,3,3]]])test(`${name} shares the captured Wavsynth modulation labels`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'sampler');
 assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Sampler mode ranges resolve code 02 and preserve unknown modes and snapshots',()=>{
 const f=read('MIDI_SAM_B','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 for(let mode=0;mode<=14;mode++){
  f.data.instruments[0].body.params.playMode=mode;
  const p=songView(f).midiMappings[0].destination.parameter;
  assert.equal(p.value,2);assert.equal(p.label,mode<=8?'DETUNE':mode<=11?'STEPS':'BPM');
  assert.equal(p.id,mode<=8?'detune':mode<=11?'steps':'bpm');
 }
 assert.equal(before.midiMappings[0].destination.label,'I00:STEPS');
 for(const mode of [15,127,255]){
  f.data.instruments[0].body.params.playMode=mode;const s=songView(f);
  assert.equal(s.midiMappings[0].destination.parameter.known,false);assert.equal(s.midiMappings[0].destination.parameter.value,2);
  assert.equal(s.midiMappings[0].destination.label,undefined);assert.equal(s.midiMappings[1].destination.label,'I00:START');
 }
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Sampler codes remain distinct from Wavsynth and unknown FX-derived guesses',()=>{
 const f=read('MIDI_SAM_A','6.6.x');assert.equal(songView(f).midiMappings[0].destination.label,'I00:START');
 for(const code of [0,1,3,4,9,13,19,255]){
  f.data.midiMappings[0].destinationParameter=code;const m=songView(f).midiMappings[0];
  assert.equal(m.destination.parameter.known,false);assert.equal(m.destination.parameter.value,code);
 }
});
test('Sampler modulation labels use the referenced saved slot type',()=>{
 const f=read('MIDI_SAM_MDA','6.6.x'),before=songView(f);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
});

test('Hypersynth main-page mappings match all twelve captured labels',()=>{
 const f=read('MIDI_HYP_A','6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 const codes=[11,12,13,14,16,17,18,20,21,22,23,24];
 const labels=['SHIFT','SWARM','WIDTH','SUBOSC','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV'];
 const ids=['shift','swarm','width','subosc','cutoff','resonance','amp','pan','dry','mod_fx','delay','reverb'];
 assert.equal(s.instruments[0].type,'hypersynth');
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.deepEqual(m.destination.parameter,{known:true,id:ids[i],label:labels[i],value:code});
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.control,String(i+4).padStart(3,'0'));assert.equal(m.display.range,'00→FF');
  assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(12).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,wavCase,types] of [['MIDI_HYP_MDA',wavCases[1],[0,1,2,3]],['MIDI_HYP_MDB',wavCases[2],[4,5,3,3]]])test(`${name} uses shared contextual modulation catalogs`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'hypersynth');assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
  assert.equal('v' in m,false);assert.equal(m.raw,f.data.midiMappings[i]);
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Hypersynth MIDI context follows the referenced instrument and saved modulator type',()=>{
 const f=read('MIDI_HYP_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Hypersynth main codes are distinct and gaps do not acquire guessed labels',()=>{
 const f=read('MIDI_HYP_A','6.6.x');f.data.midiMappings[0].destinationParameter=16;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:CUTOFF');
 f.data.instruments[0]=read('MIDI_SAM_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MFX');
 f.data.instruments[0]=read('MIDI_WAV_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:DEL');
 const h=read('MIDI_HYP_A','6.6.x');
 for(const code of [0,1,2,3,4,5,6,7,8,9,10,15,19,25,48,53,255]){
  h.data.midiMappings[0].destinationParameter=code;const m=songView(h).midiMappings[0];
  assert.equal(m.destination.parameter.known,false);assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.label,undefined);
 }
});

test('Macrosynth main-page mappings match all twelve captured labels',()=>{
 const f=read('MIDI_MAC_A','6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 const codes=[4,5,6,7,9,10,11,13,14,15,16,17];
 const labels=['TIMBRE','COLOR','DEGRADE','REDUX','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV'];
 const ids=['timbre','color','degrade','redux','cutoff','resonance','amp','pan','dry','mod_fx','delay','reverb'];
 assert.equal(s.instruments[0].type,'macrosynth');
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.deepEqual(m.destination.parameter,{known:true,id:ids[i],label:labels[i],value:code});
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.control,String(i+4).padStart(3,'0'));assert.equal(m.display.range,'00→FF');
  assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(12).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,wavCase,types] of [['MIDI_MAC_MDA',wavCases[1],[0,1,2,3]],['MIDI_MAC_MDB',wavCases[2],[4,5,3,3]]])test(`${name} uses shared contextual modulation catalogs`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'macrosynth');assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
  assert.equal('v' in m,false);assert.equal(m.raw,f.data.midiMappings[i]);
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Macrosynth MIDI context follows the referenced instrument and saved modulator type',()=>{
 const f=read('MIDI_MAC_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});

test('Macrosynth main codes use owner context and preserve unverified gaps',()=>{
 const f=read('MIDI_MAC_A','6.6.x');
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:TIMBRE');
 f.data.instruments[0]=read('MIDI_WAV_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:SIZE');
 const m=read('MIDI_MAC_A','6.6.x');
 for(const code of [0,1,2,3,8,12,18,48,53,255]){
  m.data.midiMappings[0].destinationParameter=code;
  const row=songView(m).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);
  assert.equal(row.destination.parameter.known,false);assert.equal(row.destination.label,undefined);
 }
});

test('FM main-page mappings match all twelve captured labels',()=>{
 const f=read('MIDI_FM_A','6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 const codes=[32,33,34,35,37,38,39,41,42,43,44,45];
 const labels=['MOD1','MOD2','MOD3','MOD4','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV'];
 const ids=['mod_1','mod_2','mod_3','mod_4','cutoff','resonance','amp','pan','dry','mod_fx','delay','reverb'];
 assert.equal(s.instruments[0].type,'fm_synth');
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.deepEqual(m.destination.parameter,{known:true,id:ids[i],label:labels[i],value:code});
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.control,String(i+4).padStart(3,'0'));assert.equal(m.display.range,'00→FF');
  assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(12).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,wavCase,types] of [['MIDI_FM_MDA',wavCases[1],[0,1,2,3]],['MIDI_FM_MDB',wavCases[2],[4,5,3,3]]])test(`${name} uses shared contextual modulation catalogs`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'fm_synth');assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
  assert.equal('v' in m,false);assert.equal(m.raw,f.data.midiMappings[i]);
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('FM MIDI context follows the referenced instrument and saved modulator type',()=>{
 const f=read('MIDI_FM_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});


test('FM main-page mods stay distinct from modulation mappings and unverified fields',()=>{
 const f=read('MIDI_FM_MDA','6.6.x'),before=songView(f);
 f.data.midiMappings[0].destinationParameter=0x20;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1');
 assert.equal(before.midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 for(const code of [0,1,2,3,4,0x1f,0x24,0x28,0x2e,0x30,0x35,255]){
  f.data.midiMappings[0].destinationParameter=code;
  const row=songView(f).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);
  assert.equal(row.destination.parameter.known,false);assert.equal(row.destination.label,undefined);
 }
 f.data.midiMappings[0].destinationParameter=0x20;
 f.data.instruments[0]=read('MIDI_MAC_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
});

test('External main-page mappings match all twelve captured labels',()=>{
 const f=read('MIDI_EXT_A','6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 const codes=[9,11,13,15,17,18,19,21,22,23,24,25];
 const labels=['CCA VAL','CCB VAL','CCC VAL','CCD VAL','CUTOFF','RES','AMP','PAN','DRY','MFX','DEL','REV'];
 const ids=['cca_value','ccb_value','ccc_value','ccd_value','cutoff','resonance','amp','pan','dry','mod_fx','delay','reverb'];
 assert.equal(s.instruments[0].type,'external');
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.deepEqual(m.destination.parameter,{known:true,id:ids[i],label:labels[i],value:code});
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.control,String(i+4).padStart(3,'0'));assert.equal(m.display.range,'00→FF');
  assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(12).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,wavCase,types] of [['MIDI_EXT_MDA',wavCases[1],[0,1,2,3]],['MIDI_EXT_MDB',wavCases[2],[4,5,3,3]]])test(`${name} uses shared contextual modulation catalogs`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'external');assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
  assert.equal('v' in m,false);assert.equal(m.raw,f.data.midiMappings[i]);
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('External MIDI context follows the referenced instrument and saved modulator type',()=>{
 const f=read('MIDI_EXT_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});



test('External CC values follow owner context and do not label CC-number bytes',()=>{
 const f=read('MIDI_EXT_A','6.6.x'),before=songView(f);
 assert.equal(before.midiMappings[0].destination.label,'I00:CCA VAL');
 f.data.instruments[0]=read('MIDI_WAV_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:CUTOFF');
 assert.equal(before.midiMappings[0].destination.label,'I00:CCA VAL');
 const g=read('MIDI_EXT_A','6.6.x');
 for(const code of [0,1,2,3,4,5,6,7,8,10,12,14,16,20,26,48,53,255]){
  g.data.midiMappings[0].destinationParameter=code;
  const row=songView(g).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);
  assert.equal(row.destination.parameter.known,false);assert.equal(row.destination.label,undefined);
 }
});

test('MIDI Out main-page mappings match all ten captured labels',()=>{
 const f=read('MIDI_MID_A','6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f);
 const codes=[10,12,14,16,18,20,22,24,26,28];
 const labels=['CCA VAL','CCB VAL','CCC VAL','CCD VAL','CCE VAL','CCF VAL','CCG VAL','CCH VAL','CCI VAL','CCJ VAL'];
 const ids=['cca_value','ccb_value','ccc_value','ccd_value','cce_value','ccf_value','ccg_value','cch_value','cci_value','ccj_value'];
 assert.equal(s.instruments[0].type,'midi_out');
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.group.id,'instrument');assert.equal(m.destination.index,0);
  assert.deepEqual(m.destination.parameter,{known:true,id:ids[i],label:labels[i],value:code});
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);
  assert.equal(m.display.control,String(i+4).padStart(3,'0'));assert.equal(m.display.range,'00→FF');
  assert.equal(m.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(m.destination.parameter));
 });
 assert.equal(s.midiMappings.length,128);assert.ok(s.midiMappings.slice(10).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,wavCase,types] of [['MIDI_MID_MDA',wavCases[1],[0,1,2,3]],['MIDI_MID_MDB',wavCases[2],[4,5,3,3]]])test(`${name} uses shared contextual modulation catalogs`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),s=songView(f),codes=wavCase[1],labels=wavCase[2];
 assert.equal(s.instruments[0].type,'midi_out');assert.deepEqual(f.data.instruments[0].body.modulators.map(m=>m.typeAndDestination>>4),types);
 codes.forEach((code,i)=>{
  const m=s.midiMappings[i];assert.equal(m.destination.parameter.value,code);assert.equal(m.destination.parameter.label,labels[i]);
  assert.equal(m.destination.label,`I00:${labels[i]}`);assert.equal(m.channel,1);assert.equal(m.control,i+4);assert.equal(m.display.range,'00→FF');
  assert.equal('v' in m,false);assert.equal(m.raw,f.data.midiMappings[i]);
 });
 assert.ok(s.midiMappings.slice(codes.length).every(m=>m===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('MIDI Out MIDI context follows the referenced instrument and saved modulator type',()=>{
 const f=read('MIDI_MID_MDA','6.6.x'),before=songView(f),bytes=Buffer.from(f.bytes);
 f.data.instruments[0].body.modulators[1].typeAndDestination=0x50;
 const after=songView(f);assert.equal(after.midiMappings[6].destination.parameter.label,'MOD2 LOW VAL');
 assert.equal(after.midiMappings[7].destination.parameter.label,'MOD2 HIGH VAL');assert.equal(after.midiMappings[5].destination.parameter.known,false);
 assert.equal(before.midiMappings[6].destination.parameter.label,'MOD2 DECAY');
 f.data.instruments[1]=f.data.instruments[0];f.data.midiMappings[6].destinationIndex=1;
 assert.equal(songView(f).midiMappings[6].destination.label,'I01:MOD2 LOW VAL');
 f.data.midiMappings[6].destinationIndex=255;assert.equal(songView(f).midiMappings[6].destination.parameter.known,false);
 f.data.instruments[0].body.modulators[0].typeAndDestination=0x10;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:MOD1 AMOUNT');
 f.data.instruments[0].body.modulators[0].typeAndDestination=0xf0;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});




test('MIDI Out CC value mappings differ from External and preserve unknown fields',()=>{
 const f=read('MIDI_MID_A','6.6.x'),before=songView(f);
 assert.equal(before.midiMappings[0].destination.label,'I00:CCA VAL');
 f.data.instruments[0]=read('MIDI_EXT_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);
 f.data.midiMappings[0].destinationParameter=9;
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:CCA VAL');
 assert.equal(before.midiMappings[0].destination.parameter.value,10);
 const g=read('MIDI_MID_A','6.6.x');
 for(const code of [0,1,2,3,4,5,6,7,8,9,11,13,15,17,19,21,23,25,27,29,48,53,255]){
  g.data.midiMappings[0].destinationParameter=code;
  const row=songView(g).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);
  assert.equal(row.destination.parameter.known,false);assert.equal(row.destination.label,undefined);
 }
});

const mixerCases = [
  [
    "MIDI_MIX_A",
    [
      [
        4,
        "track_1_volume",
        "TRACK 1"
      ],
      [
        5,
        "track_2_volume",
        "TRACK 2"
      ],
      [
        6,
        "track_3_volume",
        "TRACK 3"
      ],
      [
        7,
        "track_4_volume",
        "TRACK 4"
      ],
      [
        8,
        "track_5_volume",
        "TRACK 5"
      ],
      [
        9,
        "track_6_volume",
        "TRACK 6"
      ],
      [
        10,
        "track_7_volume",
        "TRACK 7"
      ],
      [
        11,
        "track_8_volume",
        "TRACK 8"
      ],
      [
        12,
        "mod_fx",
        "MODFX"
      ],
      [
        13,
        "delay",
        "DELAY"
      ],
      [
        14,
        "reverb",
        "REVERB"
      ]
    ]
  ],
  [
    "MIDI_MIX_B",
    [
      [
        15,
        "analog_input_volume",
        "INPUT"
      ],
      [
        16,
        "analog_dual_mono_input_volume",
        "INPUT R"
      ],
      [
        17,
        "usb_input_volume",
        "USB"
      ],
      [
        0,
        "mix_volume",
        "MIX VOL"
      ],
      [
        18,
        "analog_input_mod_fx",
        "IN MFX"
      ],
      [
        19,
        "analog_dual_mono_input_mod_fx",
        "IN R MFX"
      ],
      [
        20,
        "usb_input_mod_fx",
        "USB MFX"
      ],
      [
        1,
        "limiter",
        "LIMIT"
      ],
      [
        21,
        "analog_input_delay",
        "IN DEL"
      ],
      [
        22,
        "analog_dual_mono_input_delay",
        "IN R DEL"
      ],
      [
        23,
        "usb_input_delay",
        "USB DEL"
      ],
      [
        2,
        "dj_filter",
        "DJ F.CUT"
      ],
      [
        24,
        "analog_input_reverb",
        "IN REV"
      ],
      [
        25,
        "analog_dual_mono_input_reverb",
        "IN R REV"
      ],
      [
        26,
        "usb_input_reverb",
        "USB REV"
      ],
      [
        28,
        "ott",
        "OTT MIX"
      ]
    ]
  ]
];
for(const [name,expected] of mixerCases)test(`${name} matches every captured Mixer mapping`,()=>{
 const f=read(name,'6.6.x'),bytes=Buffer.from(f.bytes),rows=songView(f).midiMappings;
 expected.forEach(([value,id,label],i)=>{
  const row=rows[i];assert.equal(row.destination.group.id,'mixer');assert.equal(row.destination.index,0);
  assert.deepEqual(row.destination.parameter,{known:true,id,label,value});
  assert.equal(row.destination.label,`M${value.toString(16).toUpperCase().padStart(2,'0')}:${label}`);
  assert.equal(row.channel,1);assert.equal(row.control,i+4);assert.equal(row.display.control,String(i+4).padStart(3,'0'));
  assert.deepEqual(row.range,{minimum:0,maximum:255});assert.equal(row.display.range,'00→FF');
  assert.equal(row.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(row.destination.parameter));assert.equal('v' in row,false);
 });
 assert.equal(rows.length,128);assert.ok(rows.slice(expected.length).every(row=>row===null));
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Mixer catalog preserves uncaptured codes and indexes without borrowing other groups',()=>{
 const f=read('MIDI_MIX_A','6.6.x'),bytes=Buffer.from(f.bytes),before=songView(f);
 for(const code of [29,30,49,255]){
  f.data.midiMappings[0].destinationParameter=code;const row=songView(f).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);assert.equal(row.destination.parameter.known,false);
  assert.equal(row.destination.label,undefined);
 }
 f.data.midiMappings[0].destinationParameter=4;f.data.midiMappings[0].destinationIndex=1;
 assert.equal(songView(f).midiMappings[0].destination.label,undefined);
 f.data.midiMappings[0].destinationIndex=0;f.data.midiMappings[0].destinationType=5;
 f.data.instruments[0]=read('MIDI_WAV_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:SIZE');
 assert.equal(before.midiMappings[0].destination.label,'M04:TRACK 1');
 f.data.midiMappings[0].destinationType=11;
 assert.equal(songView(f).midiMappings[0].destination.label,'X04:DEL TIMEL');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});

const effectsExpected = [["mod_fx_depth", "MFX M.DEP"], ["mod_fx_frequency", "MFX M.FRQ"], ["mod_fx_width", "MFX WIDTH"], ["mod_fx_reverb_send", "MFX REVB"], ["delay_time_left", "DEL TIMEL"], ["delay_time_right", "DEL TIMER"], ["delay_feedback", "DEL FBK"], ["delay_width", "DEL WIDTH"], ["delay_reverb_send", "DEL REVB"], ["reverb_size", "REV SIZE"], ["reverb_decay", "REV DECAY"], ["reverb_depth", "REV M.DEP"], ["reverb_frequency", "REV M.FRQ"], ["reverb_width", "REV WIDTH"], ["reverb_shimmer", "REV SHIM"]];

for(const [fixture,type] of [['MIDI_MFX_A',0],['MIDI_MFX_B',1],['MIDI_MFX_C',2],['MIDI_MFX_D',3]])test(`${fixture} matches all captured effects destinations`,()=>{
 const f=read(fixture,'6.6.x'),bytes=Buffer.from(f.bytes),rows=songView(f).midiMappings;
 assert.equal(f.data.effectsAndScope.modFxType,type);
 const codes=[0,1,2,3,4,5,6,7,8,9,10,14,11,12,13];
 codes.forEach((value,i)=>{
  const [id,label]=effectsExpected[value],row=rows[i];
  assert.equal(row.destination.group.id,'effects');assert.equal(row.destination.index,0);
  assert.deepEqual(row.destination.parameter,{known:true,id,label,value});
  assert.equal(row.destination.label,`X${value.toString(16).toUpperCase().padStart(2,'0')}:${label}`);
  assert.equal(row.channel,1);assert.equal(row.control,i+4);assert.equal(row.display.control,String(i+4).padStart(3,'0'));
  assert.deepEqual(row.range,{minimum:0,maximum:255});assert.equal(row.display.range,'00→FF');
  assert.equal(row.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(row.destination.parameter));assert.equal('v' in row,false);
 });
 assert.equal(rows.length,128);assert.ok(rows.slice(15).every(row=>row===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Effects preserve unknown codes and indexes and resolve labels by destination group',()=>{
 const f=read('MIDI_MFX_A','6.6.x'),bytes=Buffer.from(f.bytes),before=songView(f);
 for(const code of [15,16,28,49,255]){
  f.data.midiMappings[0].destinationParameter=code;const row=songView(f).midiMappings[0];
  assert.equal(row.destination.parameter.value,code);assert.equal(row.destination.parameter.known,false);assert.equal(row.destination.label,undefined);
 }
 f.data.midiMappings[0].destinationParameter=0;
 for(const index of [1,127,255]){
  f.data.midiMappings[0].destinationIndex=index;assert.equal(songView(f).midiMappings[0].destination.label,undefined);
 }
 f.data.midiMappings[0].destinationIndex=0;f.data.midiMappings[0].destinationType=13;
 assert.equal(songView(f).midiMappings[0].destination.label,'M00:MIX VOL');
 assert.equal(before.midiMappings[0].destination.label,'X00:MFX M.DEP');
 f.data.midiMappings[0].destinationType=5;f.data.midiMappings[0].destinationParameter=4;
 f.data.instruments[0]=read('MIDI_WAV_A','6.6.x').data.instruments[0];
 assert.equal(songView(f).midiMappings[0].destination.label,'I00:SIZE');
 f.data.midiMappings[0].destinationType=11;
 assert.equal(songView(f).midiMappings[0].destination.label,'X04:DEL TIMEL');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});

const eqExpected = [
 [3,'low_gain','LOW GAIN'],[0,'low_frequency','LOW FREQ'],[6,'low_q','LOW Q'],
 [4,'mid_gain','MID GAIN'],[1,'mid_frequency','MID FREQ'],[7,'mid_q','MID Q'],
 [5,'high_gain','HI GAIN'],[2,'high_frequency','HI FREQ'],[8,'high_q','HI Q']
];
for(const [fixture,index,prefix] of [['MIDI_EQ_MIX',128,'QMX'],['MIDI_EQ_MFX',129,'QMO'],['MIDI_EQ_DEL',130,'QDE'],['MIDI_EQ_REV',131,'QRV']])test(`${fixture} matches all nine captured global EQ mappings`,()=>{
 const f=read(fixture,'6.6.x'),bytes=Buffer.from(f.bytes),rows=songView(f).midiMappings;
 const controls=fixture==='MIDI_EQ_MIX'?[4,5,6,7,8,10,11,12,13]:[4,5,6,7,8,9,10,11,12];
 eqExpected.forEach(([value,id,label],i)=>{
  const row=rows[i];assert.equal(row.destination.group.id,'eq');assert.equal(row.destination.index,index);
  assert.deepEqual(row.destination.parameter,{known:true,id,label,value});assert.equal(row.destination.label,`${prefix}:${label}`);
  assert.equal(row.channel,1);assert.equal(row.control,controls[i]);assert.equal(row.display.control,String(controls[i]).padStart(3,'0'));
  assert.deepEqual(row.range,{minimum:0,maximum:255});assert.equal(row.display.range,'00→FF');
  assert.equal(row.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(row.destination.parameter));assert.equal('v' in row,false);
 });
 assert.equal(rows.length,128);assert.ok(rows.slice(9).every(row=>row===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('Global EQ preserves unknown targets and parameters without borrowing group labels',()=>{
 const f=read('MIDI_EQ_REV','6.6.x'),bytes=Buffer.from(f.bytes),before=songView(f),raw=f.data.midiMappings[0];
 for(const index of [132,133,254,255]){
  raw.destinationIndex=index;const row=songView(f).midiMappings[0];
  assert.equal(row.destination.index,index);assert.equal(row.destination.parameter.id,'low_gain');assert.equal(row.destination.label,undefined);
 }
 raw.destinationIndex=131;
 for(const code of [9,14,255]){
  raw.destinationParameter=code;const row=songView(f).midiMappings[0];
  assert.deepEqual(row.destination.parameter,{known:false,value:code,id:undefined,label:undefined});assert.equal(row.destination.label,undefined);
 }
 raw.destinationIndex=0;raw.destinationParameter=3;raw.destinationType=11;
 assert.equal(songView(f).midiMappings[0].destination.label,'X03:MFX REVB');
 raw.destinationType=25;assert.equal(songView(f).midiMappings[0].destination.label,'Q00:LOW GAIN');
 assert.equal(before.midiMappings[0].destination.label,'QRV:LOW GAIN');assert.deepEqual(Buffer.from(f.bytes),bytes);
});

test('Limiter and Scope mappings use the verified Mixer catalog and shared targets',()=>{
 const f=read('MIDI_LIMIT','6.6.x'),bytes=Buffer.from(f.bytes),rows=songView(f).midiMappings;
 const expected=[[0,'mix_volume','MIX VOL'],[1,'limiter','LIMIT'],[2,'dj_filter','DJ F.CUT'],[28,'ott','OTT MIX'],[27,'dj_filter_type','DJF TYPE'],[3,'dj_filter_resonance','DJ F.RES']];
 const mixer=songView(read('MIDI_MIX_B','6.6.x')).midiMappings;
 expected.forEach(([value,id,label],i)=>{
  const row=rows[i];assert.equal(row.destination.group.id,'mixer');assert.equal(row.destination.index,0);
  assert.deepEqual(row.destination.parameter,{known:true,id,label,value});
  assert.equal(row.destination.label,`M${value.toString(16).toUpperCase().padStart(2,'0')}:${label}`);
  assert.equal(row.channel,1);assert.equal(row.control,i+4);assert.equal(row.display.control,String(i+4).padStart(3,'0'));
  assert.deepEqual(row.range,{minimum:0,maximum:255});assert.equal(row.display.range,'00→FF');
  assert.equal(row.raw,f.data.midiMappings[i]);assert.ok(Object.isFrozen(row.destination.parameter));assert.equal('v' in row,false);
  if(i<4)assert.deepEqual(row.destination,mixer[[3,7,11,15][i]].destination);
 });
 assert.equal(rows.length,128);assert.ok(rows.slice(6).every(row=>row===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('DJ filter mapping labels retain group context and suppress unverified Mixer indexes',()=>{
 const f=read('MIDI_LIMIT','6.6.x'),bytes=Buffer.from(f.bytes),before=songView(f),raw=f.data.midiMappings[5];
 for(const index of [1,127,255]){
  raw.destinationIndex=index;const row=songView(f).midiMappings[5];
  assert.equal(row.destination.parameter.id,'dj_filter_resonance');assert.equal(row.destination.label,undefined);
 }
 raw.destinationIndex=0;raw.destinationType=11;
 assert.equal(songView(f).midiMappings[5].destination.label,'X03:MFX REVB');
 raw.destinationType=25;assert.equal(songView(f).midiMappings[5].destination.label,'Q00:LOW GAIN');
 assert.equal(before.midiMappings[5].destination.label,'M03:DJ F.RES');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});

test('Wavsynth rotated slots match the independently captured SA labels',()=>{
 const f=read('MIDI_WAV_SA','6.6.x'),bytes=Buffer.from(f.bytes),rows=songView(f).midiMappings;
 const labels=['MOD1 AMOUNT','MOD1 ATTACK','MOD1 DECAY','MOD1 SUSTAIN','MOD1 REL','MOD2 AMOUNT','MOD2 PEAK','MOD2 BODY','MOD2 DECAY','MOD3 AMOUNT','MOD3 FREQ','MOD4 AMOUNT','MOD4 ATTACK','MOD4 HOLD','MOD4 DECAY'];
 labels.forEach((label,i)=>{assert.equal(rows[i].destination.label,`I00:${label}`);assert.equal(rows[i].control,i+4);assert.equal(rows[i].display.range,'00→FF');});
 assert.ok(rows.slice(15).every(r=>r===null));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('synthetic all-slot modulation cases follow the approved rule with explicit evidence provenance',()=>{
 const routes=require('../dist/generated/midi-catalogs').midiModulationCatalogs;
 assert.equal(routes.length,168);assert.equal(routes.filter(r=>r.evidence==='verified').length,46);
 const cases=[['ahd_env',0,[[0,'AMOUNT'],[1,'ATTACK'],[2,'HOLD'],[3,'DECAY']]],['adsr_env',1,[[0,'AMOUNT'],[1,'ATTACK'],[2,'DECAY'],[3,'SUSTAIN'],[4,'REL']]],['drum_env',2,[[0,'AMOUNT'],[1,'PEAK'],[2,'BODY'],[3,'DECAY']]],['lfo',3,[[0,'AMOUNT'],[3,'FREQ']]],['trig_env',4,[[0,'AMOUNT'],[1,'ATTACK'],[2,'HOLD'],[3,'DECAY']]],['tracking',5,[[0,'AMOUNT'],[2,'LOW VAL'],[3,'HIGH VAL']]]];
 for(const fixture of ['MIDI_WAV_MDA','MIDI_SAM_MDA','MIDI_HYP_MDA','MIDI_MAC_MDA','MIDI_FM_MDA','MIDI_EXT_MDA','MIDI_MID_MDA']){
  const f=read(fixture,'6.6.x'),bytes=Buffer.from(f.bytes),raw=f.data.midiMappings[0];
  for(let slot=0;slot<4;slot++)for(const [type,id,params] of cases){
   f.data.instruments[0].body.modulators[slot].typeAndDestination=id<<4;
   for(let offset=0;offset<6;offset++){
    raw.destinationParameter=0x31+slot*6+offset;const row=songView(f).midiMappings[0],match=params.find(p=>p[0]===offset);
    assert.equal(row.destination.label,match?`I00:MOD${slot+1} ${match[1]}`:undefined);
    assert.equal(row.destination.parameter.known,!!match);
   }
  }
  assert.deepEqual(Buffer.from(f.bytes),bytes);
 }
});


test('EQ 0A capture targets the assignment of instrument 03',()=>{
 const f=read('MIDI_EQ_0A','6.6.x'),bytes=Buffer.from(f.bytes),view=songView(f),row=view.midiMappings[0];
 assert.equal(f.data.instruments[3].generalSettings.type,0);assert.equal(f.data.instruments[3].body.eq,10);
 assert.equal(row.destination.index,10);assert.equal(row.destination.label,'Q0A:MID Q');
 assert.equal(row.destination.parameter.id,'mid_q');assert.equal(row.control,4);assert.equal(row.channel,1);assert.equal(row.display.range,'00→FF');
 assert.ok(view.midiMappings.slice(1).every(v=>v===null));
 f.data.instruments[3].body.eq=1;assert.equal(songView(f).midiMappings[0].destination.label,'Q0A:MID Q');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
test('numbered EQ target rule covers the bank while retaining globals and unknowns',()=>{
 const f=read('MIDI_EQ_0A','6.6.x'),raw=f.data.midiMappings[0];
 const catalog=require('../dist/generated/midi-catalogs').eqTargetCatalog;
 for(let index=0;index<128;index++){
  raw.destinationIndex=index;const digits=index.toString(16).padStart(2,'0');
  assert.equal(songView(f).midiMappings[0].destination.label,`Q${digits.toUpperCase()}:MID Q`);
  assert.deepEqual(catalog[index],{id:`eq_${digits}`,label:digits.toUpperCase()});
 }
 ['MX','MO','DE','RV'].forEach((label,i)=>{raw.destinationIndex=128+i;assert.equal(songView(f).midiMappings[0].destination.label,`Q${label}:MID Q`);});
 for(let index=132;index<256;index++){raw.destinationIndex=index;assert.equal(songView(f).midiMappings[0].destination.label,undefined);}
 raw.destinationIndex=127;raw.destinationParameter=255;
 assert.equal(songView(f).midiMappings[0].destination.parameter.known,false);assert.equal(songView(f).midiMappings[0].destination.label,undefined);
});
