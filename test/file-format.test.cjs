'use strict';
const serializeDocument=(doc,format)=>format==='json'?JSON.stringify(doc):require('yaml').stringify(doc);
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const eq=(x,y)=>assert.deepEqual(Buffer.from(x),Buffer.from(y));
const fixture=(fw,folder,name)=>fs.readFileSync(`${root}/fixtures/${fw}/${folder}/${name}`);
for(const fw of ['6.5.x','6.6.x'])for(const [kind,folder,extension] of [['Theme','themes','.m8t'],['Instrument','instruments','.m8i']])
 for(const file of fs.readdirSync(`${root}/fixtures/${fw}/${folder}`).filter(n=>n.endsWith(extension)))
  test(`${kind} text lossless ${fw}/${file}`,()=>{
   const bytes=fixture(fw,folder,file),value=a['read'+kind](bytes);
   for(const format of ['json','yaml']) {
    const text=a['write'+kind](value,{format}),restored=a['read'+kind](text,{format});
    eq(a['write'+kind](restored),bytes);eq(a['write'+kind](restored.clone()),bytes);
    assert.equal(restored.metadata.source,undefined);
   }
  });
for(const format of ['json','yaml'])test(`Theme ${format} edited and semantic-only construction`,()=>{
 const theme=a.readTheme(fixture('6.5.x','themes','MODIFIED.m8t'));
 const doc=JSON.parse(a.writeTheme(theme,{format:'json'}));doc.data.cursor.r=123;
 const edited=a.readTheme(format==='json'?JSON.stringify(doc):require('yaml').stringify(doc),{format});
 const expected=theme.clone();expected.cursor.r=123;eq(a.writeTheme(edited),a.writeTheme(expected));
 eq(a.writeTheme(a.readTheme(a.writeTheme(expected,{format,preserveBytes:false}),{format})),a.writeTheme(expected));
});
for(const version of ['6.0.1','6.0.2'])for(const C of [a.None,a.Wavsynth,a.Macrosynth,a.Sampler,a.MIDIOut,a.FMSynth,a.Hypersynth,a.External])
 for(const format of ['json','yaml'])test(`${C.name} ${version} ${format} semantic-only constructor reconstruction`,()=>{
  const original=new C({}, {schemaVersion:version});
  const restored=a.readInstrument(a.writeInstrument(original,{format,preserveBytes:false}),{format});
  eq(a.writeInstrument(restored),a.writeInstrument(original));
 });
for(const version of ['6.0.1','6.0.2'])for(const format of ['json','yaml'])test(`Instrument text edits validate parameters, modulators, tables and chord synchronization (${version}, ${format})`,()=>{
 const original=new a.Hypersynth({}, {schemaVersion:version});
 const doc=JSON.parse(a.writeInstrument(original,{format:'json'}));
 doc.data.parameters.chords[0].intervals[1]={enabled:true,value:12};
 doc.data.modulators[0]={type:3,destination:1,amount:40,parameters:{oscillator:0,trigger:0,frequency:25}};
 doc.data.filter.cutoff=55;doc.data.table.rows[0].fx1={command:0,value:10};
 const restored=a.readInstrument(serializeDocument(doc,format),{format});
 const expected=original.clone();expected.parameters.chords[0][1].enable();expected.parameters.chords[0][1].value=12;
 expected.setModulator(0,1,40,new a.LFOParameters({oscillator:0,trigger:0,frequency:25}));expected.filter.cutoff=55;expected.table.rows[0].fx1=new a.FX({command:0,value:10});
 eq(a.writeInstrument(restored),a.writeInstrument(expected));
 doc.data.filter.type=200;
 assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.join('.')==='data.filter.type');
});
test('generic readM8 dispatches text by kind and rejects mismatched snapshots',()=>{
 for(const [kind,original] of [['Scale',new a.Scale()],['Theme',new a.Theme()],['Instrument',new a.Sampler({}, {schemaVersion:'6.0.2'})]])for(const format of ['json','yaml']) {
  const restored=a.readM8(a['write'+kind](original,{format}),{format});
  eq(a['write'+kind](restored),a['write'+kind](original));
 }
 const doc=JSON.parse(a.writeTheme(new a.Theme(),{format:'json'}));doc.preservation.bytes=Buffer.from(a.writeScale(new a.Scale())).toString('base64');
 assert.throws(()=>a.readM8(JSON.stringify(doc),{format:'json'}),e=>e instanceof a.M8ValidationError && e.context==='readM8' && e.path.join('.')==='preservation.bytes');
});
for(const format of ['json','yaml'])test(`text imports preserve unknown enum codes but reject changing them (${format})`,()=>{
 const bytes=Buffer.from(fixture('6.6.x','instruments','WAV_DEFAULT.m8i'));
 const {instrumentLayouts}=require('../dist/generated/instrument-encoding');const l=instrumentLayouts['6.0.2'].wavsynth;
 const field=l.fields.find(f=>f.path.join('.')==='body.params.shape');assert.ok(field);
 bytes[l.headerSize+field.offset]=255;const original=a.readInstrument(bytes);
 const doc=JSON.parse(a.writeInstrument(original,{format:'json'}));doc.data.filter.cutoff=3;
 const restored=a.readInstrument(serializeDocument(doc,format),{format});assert.equal(restored.parameters.shape.value,255);assert.equal(restored.filter.cutoff,3);
 const expected=original.clone();expected.filter.cutoff=3;eq(a.writeInstrument(restored),a.writeInstrument(expected));eq(a.writeInstrument(original),bytes);
 assert.throws(()=>a.writeInstrument(original,{format:'yaml',preserveBytes:false}),a.M8ValidationError);
 doc.data.parameters.shape=254;assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.join('.')==='data.parameters.shape');
});

for(const format of ['json','yaml'])test(`preserved None names reconstruct while root Instrument variant changes reject (${format})`,()=>{
 const none=new a.None({}, {schemaVersion:'6.0.2'});
 const doc=JSON.parse(a.writeInstrument(none,{format:'json'}));doc.data.name='EMPTY';
 const imported=a.readInstrument(serializeDocument(doc,format),{format});
 eq(a.writeInstrument(imported),a.writeInstrument(new a.None({name:'EMPTY'}, {schemaVersion:'6.0.2'})));
 const sampler=JSON.parse(a.writeInstrument(new a.Sampler({}, {schemaVersion:'6.0.2'}),{format:'json'}));
 doc.data=sampler.data;
 assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),a.M8ValidationError);
});

test('JSON and YAML export matching enum values and labels',()=>{
 const original=new a.Sampler({}, {schemaVersion:'6.0.2'});
 const yaml=a.writeInstrument(original,{format:'yaml'});
 assert.match(yaml,/playMode:\n\s+value: 0x00\n\s+label: FWD/);
 const json=JSON.parse(a.writeInstrument(original,{format:'json'}));
 assert.deepEqual(json.data.parameters.playMode,{value:0,label:'FWD'});
 assert.equal('label' in json.data.parameters,false);
 eq(a.writeInstrument(a.readInstrument(yaml,{format:'yaml'})),a.writeInstrument(original));
});

for(const format of ['json','yaml'])test(`changed modulator types retain exact nested authoring error paths and causes (${format})`,()=>{
 const doc=JSON.parse(a.writeInstrument(new a.Sampler({}, {schemaVersion:'6.0.2'}),{format:'json'}));
 doc.data.modulators[0]={type:3,destination:1,amount:40,parameters:{oscillator:0,trigger:0,frequency:256}};
 assert.throws(()=>a.readInstrument(serializeDocument(doc,format),{format}),e=>e instanceof a.M8ValidationError && e.path.join('.')==='data.modulators.0.parameters.frequency' && e.cause instanceof a.M8ValidationError);
});

test('M8-style YAML mixes decimal MIDI numbers with hexadecimal controls losslessly',()=>{
 const original=a.readInstrument(fixture('6.5.x','instruments','MID_PARAMS.m8i'));
 const yaml=a.writeInstrument(original,{format:'yaml'});
 assert.match(yaml,/channel: 16\n/);assert.match(yaml,/bank: 127\n/);
 assert.match(yaml,/programChange: 126\n/);assert.match(yaml,/cc: 125\n/);assert.match(yaml,/value: 0x7C/);
 eq(a.writeInstrument(a.readInstrument(yaml,{format:'yaml'})),a.writeInstrument(original));
 const fm=a.readInstrument(fixture('6.5.x','instruments','FM_PARAMS.m8i'));
 const fmYaml=a.writeInstrument(fm,{format:'yaml'});
 assert.doesNotMatch(fmYaml,/ratio(?:Fine)?: 0x/);
 eq(a.writeInstrument(a.readInstrument(fmYaml,{format:'yaml'})),a.writeInstrument(fm));
});
