const serializeDocument=(doc,format)=>format==='json'?JSON.stringify(doc):require('yaml').stringify(doc);
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),YAML=require('yaml'),{root}=require('../scripts/source.cjs');
const eq=(x,y)=>assert.deepEqual(Buffer.from(x),Buffer.from(y));
const options={schemaVersion:'6.0.2'};
for(const format of ['json','yaml'])test(`enum ${format} accepts values, exact labels and matching objects`,()=>{
 const doc=JSON.parse(a.writeInstrument(new a.Sampler({},options),{format:'json'}));
 for(const choice of [8,'OSC PP',{value:8},{label:'OSC PP'},{value:8,label:'OSC PP'}]){
  doc.data.type='Sampler';doc.data.parameters.playMode=choice;
  const text=format==='json'?JSON.stringify(doc):YAML.stringify(doc);
  const result=a.readInstrument(text,{format});assert.equal(result.parameters.playMode.value,8);
  assert.deepEqual(JSON.parse(a.writeInstrument(result,{format:'json'})).data.parameters.playMode,{value:8,label:'OSC PP'});
 }
 for(const choice of [{value:8,label:'FWD'},'osc pp','osc_pp',{value:'0x08'}, {label:null},{value:8,id:'osc_pp'},{}]){
  doc.data.parameters.playMode=choice;
  assert.throws(()=>a.readInstrument(format==='json'?JSON.stringify(doc):YAML.stringify(doc),{format}),e=>e instanceof a.M8ValidationError && e.path.slice(0,3).join('.')==='data.parameters.playMode');
 }
});
for(const format of ['json','yaml'])test(`modulator destinations use final instrument context and null remains unset (${format})`,()=>{
 const doc=JSON.parse(a.writeInstrument(new a.Sampler({},options),{format:'json'}));
 doc.data.modulators[0].destination='LOOP ST';
 const sampler=a.readInstrument(serializeDocument(doc,format),{format});assert.equal(sampler.modulators[0].destination.value,3);
 doc.data.modulators[0].destination={value:3,label:'SIZE'};
 assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.join('.')==='data.modulators.0.destination.label');
 const wav=JSON.parse(a.writeInstrument(new a.Wavsynth({},options),{format:'json'}));wav.data.modulators[0].destination='SIZE';
 assert.equal(a.readInstrument(serializeDocument(wav,format),{format}).modulators[0].destination.value,3);
 const fm=JSON.parse(a.writeInstrument(new a.FMSynth({},options),{format:'json'}));assert.equal(fm.data.parameters.operators[0].modA,null);
 eq(a.writeInstrument(a.readInstrument(serializeDocument(fm,format),{format})),a.writeInstrument(new a.FMSynth({},options)));
});
for(const format of ['json','yaml'])test(`unknown stored enums export only their value and survive unchanged imports and clones (${format})`,()=>{
 const bytes=Buffer.from(a.writeInstrument(new a.Wavsynth({},options)));
 const {instrumentLayouts}=require('../dist/generated/instrument-encoding');const layout=instrumentLayouts['6.0.2'].wavsynth;
 const shape=layout.fields.find(f=>f.path.join('.')==='body.params.shape');bytes[layout.headerSize+shape.offset]=254;
 const doc=JSON.parse(a.writeInstrument(a.readInstrument(bytes),{format:'json'}));
 assert.deepEqual(doc.data.parameters.shape,{value:254});
 const restored=a.readInstrument(serializeDocument(doc,format),{format});eq(a.writeInstrument(restored.clone()),bytes);
 doc.data.parameters.shape={value:254,label:'NOISE'};assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),a.M8ValidationError);
 doc.data.parameters.shape={value:253};assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),a.M8ValidationError);
 delete doc.preservation;doc.data.parameters.shape={value:254};assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),a.M8ValidationError);
});
for(const format of ['json','yaml'])test(`MIDI parameter labels resolve using the final Song instrument play mode (${format})`,()=>{
 const song=a.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_SAM_A.m8s`));
 const doc=JSON.parse(a.writeSong(song,{format:'json'}));
 const mapping=doc.data.midiMappings.find(m=>m && m.destination.parameter.value===2);assert.ok(mapping);
 assert.equal(mapping.destination.parameter.label,'DETUNE');
 doc.data.instruments[0].parameters.playMode='REPITCH';mapping.destination.parameter={label:'STEPS'};
 const imported=a.readSong(serializeDocument(doc,format),{format});
 assert.equal(imported.instruments[0].parameters.playMode.value,9);
 const expected=song.clone();expected.instruments[0].parameters.playMode=9;eq(a.writeSong(imported),a.writeSong(expected));
 assert.equal(imported.midiMappings.find(m=>m?.destination.parameter.value===2).destination.parameter.label,'STEPS');
 mapping.destination.parameter={value:2,label:'DETUNE'};
 assert.throws(()=>a.readSong(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.at(-1)==='label');
});
