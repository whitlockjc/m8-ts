'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),YAML=require('yaml'),{root}=require('../scripts/source.cjs');
const encode=(doc,format)=>format==='json'?JSON.stringify(doc):YAML.stringify(doc);
const data=value=>JSON.parse(a.writeSong(value,{format:'json'}));
const equal=(x,y)=>{
 const actual=Buffer.from(x),expected=Buffer.from(y);assert.equal(actual.length,expected.length);
 if(!actual.equals(expected)){
  const offsets=[];for(let i=0;i<actual.length&&offsets.length<8;i++)if(actual[i]!==expected[i])offsets.push(`0x${i.toString(16)}: ${actual[i]} != ${expected[i]}`);
  assert.fail(`Binary mismatch at ${offsets.join(', ')}`);
 }
};
const mapping=(index,parameter,control=1)=>({channel:1,control,range:{minimum:0,maximum:255},destination:{group:5,index,parameter}});
const load=fw=>a.readSong(fs.readFileSync(`${root}/fixtures/${fw}/songs/DEFAULT.m8s`));
const wav=fw=>a.readInstrument(fs.readFileSync(`${root}/fixtures/${fw}/instruments/WAV_DEFAULT.m8i`));
for(const [fw,schemaVersion] of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])for(const format of ['json','yaml']) {
 test(`${fw} ${format} instrument replacement resolves explicit mappings against the final indexed owner`,()=>{
  const original=load(fw);original.setInstrument(7,wav(fw));original.setMIDIMapping(0,mapping(7,4));
  original.setMIDIMapping(1,{...mapping(7,0,2),destination:{group:25,index:128,parameter:0}});
  original.tables[7].rows[0].fx1=new a.FX({command:0x83,value:9});
  const before=a.writeSong(original),doc=data(original),expected=original.clone(),table=expected.tables[7];
  const sampler=new a.Sampler({parameters:{playMode:9}},{schemaVersion});
  const replacement=JSON.parse(a.writeInstrument(sampler,{format:'json'})).data;delete replacement.table;
  doc.data.instruments[7]=replacement;doc.data.midiMappings[0].destination.parameter={label:'LOOP ST'};
  expected.setInstrument(7,sampler);expected.setTable(7,table);expected.setMIDIMapping(0,mapping(7,6));
  const imported=a.readSong(encode(doc,format),{format});equal(a.writeSong(imported),a.writeSong(expected));
  assert.equal(imported.midiMappings[0].destination.label,'I07:LOOP ST');
  assert.equal(imported.instruments[7].table,imported.tables[7]);assert.equal(imported.tables[7].instrument,imported.instruments[7]);
  assert.deepEqual(imported.midiMappings[1].destination,original.midiMappings[1].destination);
  const importedBefore=a.writeSong(imported);doc.data.midiMappings[0].destination.parameter={value:6,label:'SIZE'};
  assert.throws(()=>a.readSong(encode(doc,format),{format}),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='data.midiMappings.0.destination.parameter.label');
  equal(a.writeSong(original),before);equal(a.writeSong(imported),importedBefore);
  // Complete documents explicitly choose whether to retain/re-author or clear mappings.
  // Match the preservation snapshot, including newly written inactive-slot bytes.
  doc.data.midiMappings[0]=null;const cleared=a.readSong(before),clearedTable=cleared.tables[7];
  cleared.setInstrument(7,sampler);cleared.setTable(7,clearedTable);
  equal(a.writeSong(a.readSong(encode(doc,format),{format})),a.writeSong(cleared));
 });
 test(`${fw} ${format} modulator type and slot changes resolve labels and preserve unsupported stored codes`,()=>{
  const original=load(fw);original.setInstrument(7,wav(fw));
  original.instruments[7].setModulator(1,0,128,new a.LFOParameters({oscillator:0,trigger:0,frequency:16}));
  original.setMIDIMapping(0,mapping(7,0x34));original.setMIDIMapping(1,mapping(7,0x3a,2));original.setMIDIMapping(2,mapping(7,0x32,3));
  const before=a.writeSong(original),doc=data(original),expected=original.clone();
  doc.data.instruments[7].modulators[0]={type:3,destination:0,amount:128,parameters:{oscillator:0,trigger:0,frequency:25}};
  doc.data.instruments[7].modulators[1]={type:0,destination:0,amount:128,parameters:{attack:2,hold:3,decay:4}};
  doc.data.midiMappings[0].destination.parameter={label:'MOD1 FREQ'};
  doc.data.midiMappings[1].destination.parameter={label:'MOD2 DECAY'};
  doc.data.midiMappings[2].destination.parameter={value:0x32};
  expected.instruments[7].setModulator(0,0,128,new a.LFOParameters({oscillator:0,trigger:0,frequency:25}));
  expected.instruments[7].setModulator(1,0,128,new a.AHDEnvelopeParameters({attack:2,hold:3,decay:4}));
  const imported=a.readSong(encode(doc,format),{format});equal(a.writeSong(imported),a.writeSong(expected));
  assert.equal(imported.midiMappings[0].destination.label,'I07:MOD1 FREQ');assert.equal(imported.midiMappings[1].destination.label,'I07:MOD2 DECAY');
  assert.equal(imported.midiMappings[2].destination.parameter.value,0x32);assert.equal(imported.midiMappings[2].destination.parameter.known,false);
  for(const mod of imported.instruments[7].modulators)assert.equal(mod.instrument,imported.instruments[7]);
  const importedBefore=a.writeSong(imported);
  for(const [index,value,label] of [[0,0x34,'MOD1 DECAY'],[1,0x3a,'MOD2 FREQ'],[2,0x32,'MOD1 ATTACK']]) {
   const invalid=structuredClone(doc);invalid.data.midiMappings[index].destination.parameter={value,label};
   assert.throws(()=>a.readSong(encode(invalid,format),{format}),e=>e instanceof a.M8ValidationError&&e.path.join('.')===`data.midiMappings.${index}.destination.parameter.label`);
  }
  equal(a.writeSong(original),before);equal(a.writeSong(imported),importedBefore);
 });
 test(`${fw} ${format} resource replacements copy values and use destination Song FX context`,()=>{
  const original=load(fw);original.setInstrument(0,wav(fw));
  const donor=load(fw);donor.setInstrument(0,new a.Sampler({}, {schemaVersion}));
  donor.scales[2].tune=441.25;donor.eqs[2].lowBand.gain=0.75;donor.grooves[2].setStep(0,9);
  donor.rows[2].tracks[1].chain=2;donor.rows[2].tracks[1].enableBookmark();donor.chains[2].rows[0].phrase=2;
  donor.phrases[2].rows[0].instrument=0;donor.phrases[2].rows[0].note=48;donor.phrases[2].rows[0].fx1=new a.FX({command:0x83,value:9});
  donor.tables[0].rows[0].fx1=new a.FX({command:0x83,value:9});donor.effects.delay.feedback=57;
  donor.mixer.mix=165;donor.midiSettings.syncIn.enableClock();
  const before=a.writeSong(original),donorBefore=a.writeSong(donor),doc=data(original),donorDoc=data(donor),expected=original.clone();
  for(const [bank,method,index] of [['scales','setScale',2],['eqs','setEQ',2],['grooves','setGroove',2],['rows','setRow',2],['chains','setChain',2],['phrases','setPhrase',2],['tables','setTable',0]]) {
   doc.data[bank][index]=structuredClone(donorDoc.data[bank][index]);expected[method](index,donor[bank][index]);
  }
  for(const key of ['effects','mixer','midiSettings']){doc.data[key]=structuredClone(donorDoc.data[key]);expected[key]=donor[key];}
  const imported=a.readSong(encode(doc,format),{format});equal(a.writeSong(imported),a.writeSong(expected));
  assert.equal(imported.tables[0],imported.instruments[0].table);assert.equal(imported.tables[0].instrument,imported.instruments[0]);
  assert.equal(imported.phrases[2].fxCommandDisplay(0,'fx1'),'OSC');assert.equal(donor.phrases[2].fxCommandDisplay(0,'fx1'),'PLY');
  assert.equal(imported.tables[0].fxCommandDisplay(0,'fx1'),'OSC');assert.equal(donor.tables[0].fxCommandDisplay(0,'fx1'),'PLY');
  equal(a.writeSong(original),before);equal(a.writeSong(donor),donorBefore);
  const clone=imported.clone();clone.scales[2].tune=442;clone.tables[0].rows[0].fx1.value=10;
  equal(a.writeSong(imported),a.writeSong(expected));assert.equal(clone.tables[0],clone.instruments[0].table);
 });
}
