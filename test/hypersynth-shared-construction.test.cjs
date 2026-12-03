'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {hypersynthStoredValues:stored}=require('../dist/src/models');
const read=(name,range='6.6.x')=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`));
const options=i=>({name:i.name,transpose:i.transpose,tableTick:i.tableTick,eqIndex:i.eqIndex,parameters:i.parameters,
 filter:{type:i.filter.type.value,cutoff:i.filter.cutoff,resonance:i.filter.resonance},amplifier:{amount:i.amplifier.amount,limit:i.amplifier.limit.value,pan:i.amplifier.pan},mixer:{...i.mixer},table:i.table,
 modulators:i.modulators.map(m=>({destination:m.destination.value,amount:m.amount,parameters:m.parameters}))});
for(const range of ['6.5.x','6.6.x'])test(`Hypersynth ${range} construction preserves layout and owns independent components`,()=>{
 const original=read('HYP_DEFAULT',range),h=fixtureConstruct(api.Hypersynth, options(original));
 assert.deepEqual(stored(h.parameters),stored(original.parameters));assert.equal(h.parameters.shape===undefined,range==='6.5.x');
 assert.equal(h.table.instrument,h);assert.equal(h.modulators[0].instrument,h);assert.notEqual(h.parameters,original.parameters);
 for(const field of ['filter','amplifier','mixer','table'])assert.notEqual(h[field],original[field]);
 assert.notEqual(h.parameters.chords[0][0],original.parameters.chords[0][0]);
 h.parameters.currentChordIndex=0;h.parameters.chords[0][0].value=42;
 assert.equal(stored(h.parameters).currentChord.intervals[0],42);assert.notEqual(original.parameters.chords[0][0].value,42);
 const copy=h.clone();copy.parameters.chords[0][0].value=43;assert.equal(h.parameters.chords[0][0].value,42);
 assert.equal(copy.modulators[0].instrument,copy);assert.equal(h.metadata.source,undefined);
});
test('Hypersynth authoring validates shared inputs and requires version-aware parameters',()=>{
 const v=options(read('HYP_DEFAULT')),bad=fn=>assert.throws(fn,api.M8ValidationError);
 for(const extra of [{type:'hypersynth'},{metadata:{}},{raw:{}},{schemaVersion:'6.0.2'}])bad(()=>fixtureConstruct(api.Hypersynth, {...v,...extra}));
 for(const parameters of [{...v.parameters},read('SAM_DEFAULT').parameters,null])bad(()=>fixtureConstruct(api.Hypersynth, {...v,parameters}));
 for(const [key,value] of [['name',null],['name','é'],['transpose',1],['eqIndex',128],['tableTick',256]])bad(()=>fixtureConstruct(api.Hypersynth, {...v,[key]:value}));
 for(const modulators of [[],Array(4),v.modulators.slice(1),[...v.modulators,v.modulators[0]]])bad(()=>fixtureConstruct(api.Hypersynth, {...v,modulators}));
 const wav=read('WAV_DEFAULT');wav.filter.type=8;bad(()=>fixtureConstruct(api.Hypersynth, {...v,filter:wav.filter}));
 const sampler=read('SAM_DEFAULT');const h=fixtureConstruct(api.Hypersynth, {...v,filter:sampler.filter,modulators:sampler.modulators});
 assert.equal(h.modulators[0].instrument,h);assert.deepEqual(h.modulators[0].destination,api.Hypersynth.resolveDestination(sampler.modulators[0].destination.value));
});
test('Hypersynth component construction preserves mismatched chord records and unknown stored values',()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_CHORD_A.m8i`);
 bytes[0x20]=255;bytes[0x21]=77;bytes[0x65]=0x80;
 const original=api.readInstrument(bytes),expected=stored(original.parameters);
 for(const h of [fixtureConstruct(api.Hypersynth, options(original)),fixtureConstruct(api.Hypersynth, original),original.clone()]){
  assert.deepEqual(stored(h.parameters),expected);assert.equal(h.parameters.currentChord,undefined);
  h.parameters.currentChordIndex=0;h.parameters.chords[0][0].value=42;assert.equal(stored(h.parameters).currentChord.intervals[0],42);
  assert.deepEqual(stored(original.parameters),expected);
 }
 assert.deepEqual(original.clone().metadata.source.bytes,original.metadata.source.bytes);
 assert.equal(fixtureConstruct(api.Hypersynth, original).metadata.source,undefined);
});
test('Song accepts explicit Hypersynth inputs and retains owned mapping context',()=>{
 const source=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_HYP_A.m8s`));
 const {scale,key,metadata:_sourceMetadata,...values}=source;
 const song=fixtureConstruct(api.Song, {...values,key:key.value,instruments:[{type:'hypersynth',...options(source.instruments[0]),name:'HYP'},...source.instruments.slice(1)]});
 assert.ok(song.instruments[0] instanceof api.Hypersynth);assert.equal(song.instruments[0].table.instrument,song.instruments[0]);
 assert.deepEqual(song.midiMappings[0].destination,source.midiMappings[0].destination);
 assert.notEqual(song.clone().instruments[0].parameters.chords[0],song.instruments[0].parameters.chords[0]);
});
