'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),YAML=require('yaml'),{root}=require('../scripts/source.cjs');
const encode=(doc,format)=>format==='json'?JSON.stringify(doc):YAML.stringify(doc);
const equal=(actual,expected)=>assert.deepEqual(Buffer.from(actual),Buffer.from(expected));
const variants=[['NONE',a.None],['WAV',a.Wavsynth],['MAC',a.Macrosynth],['SAM',a.Sampler],['FM',a.FMSynth],['HYP',a.Hypersynth],['EXT',a.External],['MID',a.MIDIOut]];
for(const [fw,schemaVersion] of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])for(const [prefix,C] of variants)for(const format of ['json','yaml'])
 test(`${C.name} ${schemaVersion} ${format} edits match public API edits`,()=>{
  // None names are constructor-only; other types use loaded fixture snapshots.
  const original=C===a.None?new C({}, {schemaVersion}):a.readInstrument(fs.readFileSync(`${root}/fixtures/${fw}/instruments/${prefix}_DEFAULT.m8i`));
  const before=a.writeInstrument(original),doc=JSON.parse(a.writeInstrument(original,{format:'json'}));
  const expected=C===a.None?new C({name:'EDITED'}, {schemaVersion}):original.clone();
  doc.data.name='EDITED';if(C!==a.None)expected.name='EDITED';
  const p=doc.data.parameters,e=expected.parameters;
  if(C===a.Wavsynth){p.shape='NOISE';p.size=33;e.shape=8;e.size=33;}
  if(C===a.Macrosynth){p.shape='MORPH';p.timbre=44;e.shape=1;e.timbre=44;}
  if(C===a.Sampler){p.playMode='REPITCH';p.modeAmount=32;p.start=17;e.playMode=9;e.modeAmount=32;e.start=17;}
  if(C===a.FMSynth){p.algorithm=1;p.operators[0].ratio=7;p.operators[0].ratioFine=25;e.algorithm=1;e.operators[0].ratio=7;e.operators[0].ratioFine=25;}
  if(C===a.Hypersynth){
   p.shift=33;e.shift=33;p.chords[0].intervals[1]={enabled:false,value:12};e.chords[0][1].value=12;e.chords[0][1].disable();
   if(schemaVersion==='6.0.2'){p.shape='SINE ORGAN';e.shape=11;}else assert.equal('shape' in p,false);
  }
  if(C===a.External||C===a.MIDIOut){p.channel=7;p.cca={cc:12,value:34};e.channel=7;e.cca=new a.CustomCC({cc:12,value:34});}
  const restored=a.readInstrument(encode(doc,format),{format});
  equal(a.writeInstrument(restored),a.writeInstrument(expected));
  equal(a.writeInstrument(original),before);
  // Invalid edits must reject without altering the original or successful import.
  const restoredBefore=a.writeInstrument(restored);doc.data.name='X'.repeat(100);
  assert.throws(()=>a.readInstrument(encode(doc,format),{format}),a.M8ValidationError);
  equal(a.writeInstrument(original),before);equal(a.writeInstrument(restored),restoredBefore);
 });
for(const fw of ['6.5.x','6.6.x'])for(const format of ['json','yaml'])
 test(`loaded ${fw} Song ${format} resource edits match public API edits`,()=>{
  const original=a.readSong(fs.readFileSync(`${root}/fixtures/${fw}/songs/DEFAULT.m8s`));
  const before=a.writeSong(original),expected=original.clone(),doc=JSON.parse(a.writeSong(original,{format:'json'}));
  doc.data.name='EDITED';expected.name='EDITED';doc.data.tempo=123.25;expected.tempo=123.25;
  doc.data.scales[0].tune=441.25;expected.scales[0].tune=441.25;
  doc.data.eqs[0].lowBand.gain=0.75;expected.eqs[0].lowBand.gain=0.75;
  doc.data.grooves[0].steps[0]=9;expected.grooves[0].setStep(0,9);
  doc.data.rows[0].tracks['1'].chain=0;expected.rows[0].tracks[1].chain=0;
  doc.data.chains[0].rows[0].phrase=0;expected.chains[0].rows[0].phrase=0;
  doc.data.phrases[0].rows[0].note=48;expected.phrases[0].rows[0].note=48;
  doc.data.phrases[0].rows[0].fx1={command:0,value:20};expected.phrases[0].rows[0].fx1=new a.FX({command:0,value:20});
  doc.data.tables[0].rows[0].volume=50;expected.tables[0].rows[0].volume=50;
  doc.data.mixer.inputs.analog.dualMonoSends.delay=7;expected.mixer.inputs.analog.dualMonoSends.delay=7;
  doc.data.midiSettings.syncIn.clock=true;expected.midiSettings.syncIn.enableClock();
  const restored=a.readSong(encode(doc,format),{format});equal(a.writeSong(restored),a.writeSong(expected));equal(a.writeSong(original),before);
  const restoredBefore=a.writeSong(restored);doc.data.eqs[0].lowBand.gain=41;
  assert.throws(()=>a.readSong(encode(doc,format),{format}),a.M8ValidationError);
  equal(a.writeSong(original),before);equal(a.writeSong(restored),restoredBefore);
 });
