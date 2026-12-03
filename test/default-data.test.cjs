'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
const defaults=require('../generated/defaults.json');
const evidence=require(path.join(root,'defaults/generated/evidence.json'));
const types={wavsynth:0,macrosynth:1,sampler:2,midi_out:3,fm_synth:4,hypersynth:5,external:6,none:255,ahd_env:0,adsr_env:1,drum_env:2,lfo:3,trig_env:4,tracking:5};
// Independent comparison against domain readers, not the canonical projection implementation.
// Public nullable controls now match the canonical format directly.
function compare(actual,expected,location){
 if(location.endsWith('.name') && expected===''){
  assert.ok(actual===null || typeof actual==='string',location);
  return; // Approved unsaved-name policy; fixtures carry export names or FF empty-slot names.
 }
 if(location.endsWith('.directory') && expected==='/Songs/'){
  assert.ok(typeof actual==='string' && actual.startsWith('/Songs/'),location);
  return; // Explicit approved authoring directory; fixture subdirectory is provenance.
 }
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
for(const [id,document]of Object.entries(defaults)){
 test(`generated semantic defaults match reader fixture evidence: ${id}`,()=>{
  assert.equal(document.formatVersion,1);
  for(const observation of evidence[id].observations){
   const source=api.readM8(fs.readFileSync(path.join(root,observation.fixture)));
   let actual=source;
   if(document.kind==='eq'){
    const role=id.split('/').at(-1);
    actual=role==='instrument'?source.eqs[0]:role==='mixer'?source.mixer.eq:source.effects[role==='modFX'?'modFx':role].eq;
   }else if(document.kind==='modulator'){
    const owner=source instanceof api.Song?source.instruments[0]:source;
    const slot=Number(/modulators\[(\d+)\]$/.exec(observation.selector)[1]);
    actual=owner.modulators[slot];
   }else assert.equal(source.schema.version,document.schemaVersion);
   compare(actual,document.data,id);
  }
 });
}
test('generated data is canonical JSON, carries no mutable runtime instances, and remains private',()=>{
 assert.deepEqual(defaults,JSON.parse(fs.readFileSync(path.join(root,'defaults/generated/defaults.json'))));
 const a=JSON.parse(JSON.stringify(defaults['song/6.6.2/default'].data));
 a.instruments[0].name='EDIT';assert.equal(a.instruments[1].name,'');
 a.eqs[0].lowBand.gain=1;assert.equal(a.eqs[1].lowBand.gain,0);
 assert.equal('defaults' in api,false);
 assert.equal('formatVersion' in new api.Scale(),false);
});
