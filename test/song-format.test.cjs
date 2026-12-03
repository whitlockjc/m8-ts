'use strict';
const serializeDocument=(doc,format)=>format==='json'?JSON.stringify(doc):require('yaml').stringify(doc);
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const eq=(x,y)=>assert.deepEqual(Buffer.from(x),Buffer.from(y));
const fixture=(fw,name)=>fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`);
// Discover the complete Song inventory, including retained synthetic/superseded
// artifacts. Their round-trip checks do not establish new firmware observations.
const songFixtures=['6.5.x','6.6.x'].flatMap(fw=>
 fs.readdirSync(`${root}/fixtures/${fw}/songs`).filter(file=>/\.(m8s|bin)$/.test(file)).sort().map(file=>({fw,file})));
test('Song interchange inventory includes every portable and retained binary fixture',()=>{
 for(const [fw,minimum] of [['6.5.x',23],['6.6.x',76]])
  assert.ok(songFixtures.filter(f=>f.fw===fw&&f.file.endsWith('.m8s')).length>=minimum,`${fw}: portable Song inventory unexpectedly shrank`);
 for(const file of ['DIR_EMPTY_SYNTHETIC.bin','WRITE_NEW_SYNTHETIC.bin','PPQ_DOWN_A_SUPERSEDED.bin','PPQ_DOWN_B_SUPERSEDED.bin'])
  assert.ok(songFixtures.some(f=>f.fw==='6.6.x'&&f.file===file),`Missing retained artifact: ${file}`);
});
for(const {fw,file} of songFixtures) {
 test(`Song JSON/YAML ${fw}/${file} exact roundtrip`,()=>{
  const bytes=fs.readFileSync(`${root}/fixtures/${fw}/songs/${file}`),song=a.readSong(bytes);
  for(const format of ['json','yaml']) {
   const restored=a.readSong(a.writeSong(song,{format}),{format});
   assert.deepEqual(Buffer.from(a.writeSong(restored)),bytes,`${fw}/${file}: ${format} must preserve every byte`);
  }
 });
}
for(const schemaVersion of ['6.5.0','6.6.2'])test(`Song ${schemaVersion} fresh JSON/YAML and semantic-only construction`,()=>{
 const song=new a.Song({}, {schemaVersion});
 for(const format of ['json','yaml'])for(const preserveBytes of [true,false]) {
  const restored=a.readSong(a.writeSong(song,{format,preserveBytes}),{format});
  eq(a.writeSong(restored),a.writeSong(song));assert.equal(restored.metadata.source,undefined);assert.ok(restored.instruments.every(i=>i.metadata.source===undefined));
 }
});
for(const format of ['json','yaml'])test(`Song edits retain table ownership, FX context, references, hidden sends and MIDI ownership (${format})`,()=>{
 const song=a.readSong(fixture('6.6.x','MIDI_WAV_A'));
 const doc=JSON.parse(a.writeSong(song,{format:'json'}));
 doc.data.instruments[0].parameters.size=35;doc.data.tables[0].rows[2].fx2={command:0x80,value:12};
 doc.data.mixer.inputs.analog.dualMonoSends.delay=7;doc.data.rows[3].tracks['2'].bookmarked=true;
 doc.data.midiSettings.syncIn.clock=true;doc.data.chains[0].rows[0].phrase=2;
 const restored=a.readSong(serializeDocument(doc,format),{format});
 const expected=song.clone();expected.instruments[0].parameters.size=35;expected.tables[0].rows[2].fx2=new a.FX({command:0x80,value:12});
 expected.mixer.inputs.analog.dualMonoSends.delay=7;expected.rows[3].tracks[2].enableBookmark();expected.midiSettings.syncIn.enableClock();expected.chains[0].rows[0].phrase=2;
 eq(a.writeSong(restored),a.writeSong(expected));assert.equal(restored.instruments[0].table,restored.tables[0]);
 assert.equal(restored.instruments[0].modulators[0].instrument,restored.instruments[0]);
 assert.deepEqual(restored.midiMappings[0].destination,expected.midiMappings[0].destination);
});
test('Song text rejects unknown PPQ without disturbing binary preservation',()=>{
 const bytes=Buffer.from(fixture('6.6.x','DEFAULT'));bytes[0x1B6A6]=7;
 const song=a.readSong(bytes);assert.equal(song.grooves[0].ppq,undefined);
 assert.throws(()=>a.writeSong(song,{format:'json'}),e=>e instanceof a.M8ValidationError && e.expected.includes('known PPQ'));
 eq(a.writeSong(song),bytes);
});
for(const format of ['json','yaml'])test(`mapping destination swaps are staged and unrelated invalid stored codes survive range edits (${format})`,()=>{
 const song=a.readSong(fixture('6.6.x','MIDI_WAV_A'));
 const doc=JSON.parse(a.writeSong(song,{format:'json'}));
 [doc.data.midiMappings[0].destination,doc.data.midiMappings[1].destination]=[doc.data.midiMappings[1].destination,doc.data.midiMappings[0].destination];
 const imported=a.readSong(serializeDocument(doc,format),{format});
 assert.deepEqual(JSON.parse(a.writeSong(imported,{format:'json'})).data.midiMappings,doc.data.midiMappings);
 const bytes=Buffer.from(a.writeSong(song));
 const {songLayouts}=require('../dist/generated/song-encoding');const layout=songLayouts[song.schema.version];
 const mapping=layout.fields.find(f=>f.id==='midi_mappings'),channel=mapping.fields.find(f=>f.id==='channel');
 bytes[layout.headerSize+mapping.offset+channel.offset]=255;
 const outlier=a.readSong(bytes),edited=JSON.parse(a.writeSong(outlier,{format:'json'}));edited.data.midiMappings[0].range={minimum:99,maximum:10};
 const restored=a.readSong(serializeDocument(edited,format),{format});
 const expected=outlier.clone();expected.midiMappings[0].range={minimum:99,maximum:10};eq(a.writeSong(restored),a.writeSong(expected));eq(a.writeSong(outlier),bytes);
 assert.equal(restored.midiMappings[0].channel.value,255);assert.deepEqual(restored.midiMappings[0].range,{minimum:99,maximum:10});
});
test('canonical YAML Song defaults, aliases and generic routing reconstruct independent Songs',()=>{
 const text=fs.readFileSync(`${root}/defaults/song/6.6.2/default.yaml`,'utf8');
 const restored=a.readM8(text,{format:'yaml'}),expected=new a.Song({}, {schemaVersion:'6.6.2'});
 eq(a.writeSong(restored),a.writeSong(expected));
 assert.notEqual(restored.eqs[0],restored.eqs[1]);assert.notEqual(restored.tables[0],restored.tables[1]);
});

for(const format of ['json','yaml'])test(`final mapping duplicates are rejected even when the other slot only edits its range (${format})`,()=>{
 const song=a.readSong(fixture('6.6.x','MIDI_WAV_A'));
 const doc=JSON.parse(a.writeSong(song,{format:'json'}));
 doc.data.midiMappings[0].destination=doc.data.midiMappings[1].destination;
 doc.data.midiMappings[1].range={minimum:22,maximum:44};
 assert.throws(()=>a.readSong(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.join('.')==='data.midiMappings.0.destination');
});
for(const format of ['json','yaml'])test(`Song projection excludes derived state and variant replacement retains the Table bank (${format})`,()=>{
 const song=new a.Song({}, {schemaVersion:'6.6.2'});
 song.setInstrument(0,new a.Wavsynth({}, {schemaVersion:'6.0.2'}));
 song.tables[0].rows[0].fx1=new a.FX({command:0,value:22});
 const doc=JSON.parse(a.writeSong(song,{format:'json'}));
 assert.equal('table' in doc.data.instruments[0],false);
 assert.equal('metadata' in doc.data,false);assert.equal('swing' in doc.data.grooves[0],false);
 assert.deepEqual(Object.keys(doc.data.rows[0].tracks),['1','2','3','4','5','6','7','8']);
 const replacement=JSON.parse(a.writeInstrument(new a.Sampler({}, {schemaVersion:'6.0.2'}),{format:'json',preserveBytes:false})).data;
 delete replacement.table;doc.data.instruments[0]=replacement;
 const imported=a.readSong(serializeDocument(doc,format),{format});
 assert.ok(imported.instruments[0] instanceof a.Sampler);
 assert.equal(imported.instruments[0].table,imported.tables[0]);
 assert.equal(imported.tables[0].rows[0].fx1.value,22);
});

test('mixed Song YAML keeps decimal quantities, booleans, nulls and hex references lossless',()=>{
 const song=new a.Song({tempo:123.25},{schemaVersion:'6.6.2'});
 song.scales[0].tune=439.97;song.eqs[0].lowBand.gain=-0.25;
 song.mixer.tracks[1].volume=127;song.midiSettings.syncIn.enableClock();
 const yaml=a.writeSong(song,{format:'yaml'});
 assert.match(yaml,/tempo: 123.25/);assert.match(yaml,/tune: 439.97/);
 assert.match(yaml,/gain: -0.25/);assert.match(yaml,/ppq: 24/);
 assert.match(yaml,/volume: 0x7F/);assert.match(yaml,/clock: true/);assert.match(yaml,/chain: null/);
 eq(a.writeSong(a.readSong(yaml,{format:'yaml'})),a.writeSong(song));
});
