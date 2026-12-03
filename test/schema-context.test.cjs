'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const read=(family,kind,name)=>api['read'+kind](fs.readFileSync(`${root}/fixtures/${family}/${kind.toLowerCase()}s/${name}`));
const song=family=>read(family,'Song','DEFAULT.m8s');
const songOptions=s=>{const {metadata,scale,key,...v}=s;return {...v,key:key.value};};
const instrumentOptions=i=>{const {type,metadata,...v}=i;return type==='none'?{name:i.name}:v;};

test('selectors are explicit, exclusive, registered, captured once and immutable',()=>{
 for(const schema of [undefined,null,'6.0.2',{},[],{schemaVersion:'6.0.2',firmwareVersion:'6.6.x'},{schemaVersion:'6.0.2',extra:true},{schemaVersion:'6.6.x'},{firmwareVersion:'6.6.3C'},{firmwareVersion:'6.x'},{firmwareVersion:'6.7.x'}])
  assert.throws(()=>new api.None({name:'EMPTY'},schema),api.M8ValidationError);
 let reads=0;const a=new api.None({name:'EMPTY'},{get firmwareVersion(){reads++;return '6.6.3';}});
 assert.equal(reads,1);assert.equal(a.schema.version,'6.0.2');assert.equal(a.metadata.schemaVersion,undefined);
 assert.equal(a.schema,new api.None({name:'EMPTY'},{schemaVersion:'6.0.2'}).schema);
 assert.ok(Object.isFrozen(a.schema));assert.throws(()=>{a.schema.version='6.0.1'},TypeError);assert.throws(()=>{a.schema={}},TypeError);
 const caller=new Error('caller');assert.throws(()=>new api.None({name:'EMPTY'},{get schemaVersion(){throw caller}}),e=>e===caller);
 const copy=new api.None(a);assert.equal(copy.schema,a.schema);
 assert.throws(()=>new api.None(a,{schemaVersion:'6.0.1'}),api.M8ValidationError);
});
for(const [family,sv,iv]of [['6.5.x','6.5.0','6.0.1'],['6.6.x','6.6.2','6.0.2']])test(`${family} reader, clones and plain nested options share schema-derived contexts`,()=>{
 const s=song(family);assert.equal(s.schema.version,sv);
 assert.equal(s.effects.schema.version,sv);assert.equal(s.effects.modFx.schema.version,sv);assert.equal(s.rows[0].schema.version,sv);
 assert.equal(s.instruments[0].schema.version,iv);assert.equal(s.scales[0].schema.version,'4.0.1');
 const input=songOptions(s);input.instruments=s.instruments.map(()=>({type:'none',name:'EMPTY'}));
 input.effects={modFx:{type:0,depth:0,frequency:0,width:0,reverbSend:0,eq:s.effects.modFx.eq},delay:s.effects.delay,reverb:s.effects.reverb};
 input.rows=s.rows.map(r=>({tracks:r.tracks,bookmarkColor:r.bookmarkColor===null?null:r.bookmarkColor.value}));
 const fresh=new api.Song(input,{firmwareVersion:family});
 assert.equal(fresh.schema,s.schema);assert.equal(fresh.metadata.source,undefined);assert.equal(fresh.effects.modFx.schema.version,sv);
 for(const c of [new api.Song(s),s.clone(),fresh.clone()]){
  assert.equal(c.schema,s.schema);assert.equal(c.instruments[0].schema.version,iv);assert.equal(c.rows[0].schema.version,sv);
 }
 assert.deepEqual(s.clone().metadata.source.bytes,s.metadata.source.bytes);
 assert.throws(()=>new api.Song(s,{schemaVersion:sv==='6.5.0'?'6.6.2':'6.5.0'}),api.M8ValidationError);
});
test('cross-context replacement rejects atomically, even for shared controls',()=>{
 const a=song('6.5.x'),b=read('6.6.x','Song','MIDI_REPL_A.m8s');
 const bank=b.instruments,installed=bank[0],tables=b.tables,table=tables[0],mappings=[...b.midiMappings],effects=b.effects,row=b.rows[0];
 assert.throws(()=>b.setInstrument(0,a.instruments[0]),api.M8ValidationError);
 assert.throws(()=>{b.effects=a.effects},api.M8ValidationError);
 assert.throws(()=>b.setRow(0,a.rows[0]),api.M8ValidationError);
 assert.equal(b.instruments,bank);assert.equal(bank[0],installed);assert.equal(b.tables,tables);assert.equal(tables[0],table);
 assert.deepEqual([...b.midiMappings],mappings);assert.equal(b.effects,effects);assert.equal(b.rows[0],row);
 assert.throws(()=>new api.Song({...songOptions(b),effects:a.effects},{schemaVersion:b.schema.version}),api.M8ValidationError);
 assert.throws(()=>new api.Effects({...b.effects,modFx:a.effects.modFx},{schemaVersion:b.schema.version}),api.M8ValidationError);
});
test('singleton Scale and Theme selection is explicit-capable and copies preserve provenance rules',()=>{
 const scale=new api.Scale();assert.equal(scale.schema.version,'4.0.1');assert.equal(new api.Scale({}, {firmwareVersion:'6.5.x'}).schema,scale.schema);
 assert.throws(()=>new api.Scale({}, {schemaVersion:'6.0.2'}),api.M8ValidationError);
 const theme=read('6.5.x','Theme','DEFAULT.m8t');assert.equal(theme.schema.version,'1.0.2');
 assert.equal(new api.Theme(theme).schema,theme.schema);assert.equal(new api.Theme(theme).metadata.source,undefined);
 assert.deepEqual(theme.clone().metadata.source.bytes,theme.metadata.source.bytes);
 assert.throws(()=>new api.Theme(theme,{source:{bytes:new Uint8Array()}}),api.M8ValidationError);
});
test('Hypersynth options inherit context and outlier shapes survive only same-context copying',()=>{
 const original=read('6.6.x','Instrument','HYP_CHORD_A.m8i');
 const p=original.parameters;
 const options={shape:p.shape.value,shift:p.shift,swarm:p.swarm,width:p.width,subosc:p.subosc,scaleIndex:p.scaleIndex,currentChordIndex:p.currentChordIndex,chords:p.chords};
 const authored=new api.Hypersynth({...instrumentOptions(original),parameters:options},{firmwareVersion:'6.6.x'});
 assert.equal(authored.parameters.schema.version,'6.0.2');
 const old=read('6.5.x','Instrument','HYP_DEFAULT.m8i');
 assert.equal(old.parameters.shape,undefined);assert.throws(()=>{authored.parameters=old.parameters},api.M8ValidationError);
 assert.throws(()=>new api.Hypersynth(instrumentOptions(old),{firmwareVersion:'6.6.x'}),api.M8ValidationError);
 const models=require('../dist/src/models'),state={...models.hypersynthStoredValues(p),shape:254};
 const unknown=models.hypersynthParametersFromValues(state,'6.0.2');
 assert.equal(unknown.clone().shape.value,254);assert.equal(new api.HypersynthParameters(unknown).shape.value,254);
 assert.throws(()=>new api.HypersynthParameters(unknown,{schemaVersion:'6.0.1'}),api.M8ValidationError);
});
