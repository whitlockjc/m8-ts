'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../dist/src'),defaults=require('../generated/defaults.json');
const types={wavsynth:0,macrosynth:1,sampler:2,midi_out:3,fm_synth:4,hypersynth:5,external:6,none:255,ahd_env:0,adsr_env:1,drum_env:2,lfo:3,trig_env:4,tracking:5};
// Independent comparison against domain readers, not the canonical projection implementation.
// Public nullable controls now match the canonical format directly.
function compare(actual,expected,location){
 if(actual!==null && typeof actual==='object' && 'known' in actual && 'value' in actual)actual=actual.value;
 if(location.endsWith('.type') && typeof actual==='string')actual=types[actual];
 if(Array.isArray(expected)){
  assert.equal(actual.length,expected.length,location);
  expected.forEach((value,i)=>compare(actual[i],value,`${location}[${i}]`));
 }else if(expected!==null && typeof expected==='object'){
  assert.ok(actual,location);
  for(const [key,value]of Object.entries(expected))compare(key==='intervals' && actual instanceof api.Chord?[...actual]:actual[key],value,`${location}.${key}`);
 }else assert.deepEqual(actual,expected,location);
}

const instrumentClasses={sam:api.Sampler,wav:api.Wavsynth,mac:api.Macrosynth,fm:api.FMSynth,hyp:api.Hypersynth,ext:api.External,mid:api.MIDIOut,none:api.None};
for(const [id,d]of Object.entries(defaults)){
 if(!['song','instrument','modulator'].includes(d.kind))continue;
 test(`public default construction matches canonical data: ${id}`,()=>{
  let actual;
  if(d.kind==='song')actual=new api.Song({}, {schemaVersion:d.schemaVersion});
  if(d.kind==='instrument')actual=new instrumentClasses[id.split('/')[2]]({}, {schemaVersion:d.schemaVersion});
  if(d.kind==='modulator'){
   const classes=[api.AHDEnvelope,api.ADSREnvelope,api.DrumEnvelope,api.LFO,api.TriggerEnvelope,api.Tracking];
   actual=new classes[d.data.type]({},new api.Wavsynth({}, {schemaVersion:'6.0.1'}));
  }
  compare(actual,d.data,id);
 });
}
test('contextual defaults, falsy overrides and independent children',()=>{
 const s=new api.Song({tempo:1,mixer:{mix:0,inputs:{analog:{volume:0,dualMonoVolume:null}}}},{schemaVersion:'6.6.2'});
 assert.equal(s.tempo,1);assert.equal(s.mixer.mix,0);assert.equal(s.mixer.inputs.analog.dualMonoVolume,null);
 assert.equal(s.mixer.inputs.analog.sends.modFx,0);assert.equal(s.mixer.sends.modFx,224);
 assert.equal(s.midiSettings.input.tracks[8].channel,8);
 assert.equal(new api.ExternalParameters({cca:{value:0}}).cca.cc,1);
 assert.equal(new api.ExternalParameters().ccd.cc,4);assert.equal(new api.CustomCC().cc,null);
 assert.equal(new api.MIDIOutParameters().cca.value,null);
 s.eqs[0].lowBand.gain=1;assert.equal(s.eqs[1].lowBand.gain,0);
 s.scales[0].intervals[0].offset=1;assert.equal(s.scales[1].intervals[0].offset,0);
 const a=new api.Sampler({parameters:{slice:0},filter:{cutoff:0},modulators:[{},{},{},{}]},{schemaVersion:'6.0.2'}),b=new api.Sampler({}, {schemaVersion:'6.0.2'});
 assert.equal(a.filter.cutoff,0);assert.equal(a.parameters.slice,0);a.modulators[0].amount=0;assert.equal(a.modulators[1].amount,b.modulators[1].amount);
 assert.notEqual(a.table,b.table);assert.equal(a.name,'');
});
test('defaults do not fill holes in supplied banks, accept null objects, or relax setters',()=>{
 for(const key of ['eqs','instruments','scales','tables','phrases','chains','grooves','rows','midiMappings']){
  const count=defaults['song/6.6.2/default'].data[key].length;
  for(const entries of [[],Array(count),Array(count).fill(undefined)])assert.throws(()=>new api.Song({[key]:entries},{schemaVersion:'6.6.2'}),api.M8ValidationError,key);
 }
 for(const key of ['mixer','effects','midiSettings','liveQuantize'])assert.throws(()=>new api.Song({[key]:null},{schemaVersion:'6.6.2'}),api.M8ValidationError,key);
 for(const key of ['filter','amplifier','mixer','parameters','table','modulators'])assert.throws(()=>new api.Sampler({[key]:null},{schemaVersion:'6.0.2'}),api.M8ValidationError,key);
 const objects=[new api.SamplerParameters(),new api.WavsynthParameters(),new api.MacrosynthParameters(),new api.FMSynthOperatorParameters(),new api.ExternalParameters(),new api.MIDIOutParameters(),new api.CustomCC(),new api.ChordInterval(),new api.Mixer(),new api.MIDISettings(),new api.AHDEnvelopeParameters(),new api.ADSREnvelopeParameters(),new api.DrumEnvelopeParameters(),new api.LFOParameters(),new api.TriggerEnvelopeParameters(),new api.TrackingParameters()];
 for(const object of objects)for(let p=object;p&&p!==Object.prototype;p=Object.getPrototypeOf(p))for(const [key,desc] of Object.entries(Object.getOwnPropertyDescriptors(p)))if(desc.set)assert.throws(()=>{object[key]=undefined},api.M8ValidationError,`${object.constructor.name}.${key}`);
});
const fs=require('node:fs'),{root}=require('../scripts/source.cjs');
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])for(const [role,C]of Object.entries(instrumentClasses))test(`${fw} minimal ${C.name} reconstructs M8 default bytes`,()=>{
 const name=`${role.toUpperCase()}_DEFAULT`,file=`${root}/fixtures/${fw}/instruments/${name}.m8i`;
 const actual=new C({name},{schemaVersion});
 assert.deepEqual(Buffer.from(api.writeInstrument(actual)),fs.readFileSync(file));
});
for(const schemaVersion of ['6.5.0','6.6.2'])test(`${schemaVersion} default Song serializes, clones losslessly and keeps empty names private`,()=>{
 const song=new api.Song({}, {schemaVersion}),out=api.writeSong(song),loaded=api.readSong(out);
 assert.deepEqual(api.writeSong(loaded),out);assert.deepEqual(api.writeSong(song.clone()),out);
 assert.equal(song.instruments[0].name,'');assert.equal(loaded.instruments[0].name,null);
 const {instrumentLayouts}=require('../dist/generated/instrument-encoding'),l=instrumentLayouts[song.instruments[0].schema.version].none,n=l.fields.find(f=>f.path.join('.')==='general_settings.name');
 for(const inst of [song.instruments[0],song.instruments[0].clone(),new api.None(song.instruments[0])])assert.deepEqual([...api.writeInstrument(inst).slice(l.headerSize+n.offset,l.headerSize+n.offset+n.size)],Array(n.size).fill(255));
 const standalone=new api.None({}, {schemaVersion:song.instruments[0].schema.version});assert.deepEqual([...api.writeInstrument(standalone).slice(l.headerSize+n.offset,l.headerSize+n.offset+n.size)],Array(n.size).fill(0));
});
