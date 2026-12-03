'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxSlot} = require('./named-fx-helpers.cjs');
const {songView}=require('../dist/src/song');
const {scaleView}=require('../dist/src/scale');
const {themeView}=require('../dist/src/theme');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
const bytes=(range,kind,name)=>fs.readFileSync(path.join(root,`fixtures/${range}/${kind}/${name==='DEFAULT.m8n'?(range==='6.5.x'?'CHROMATIC_DEFAULT.m8n':'CHROMATIC.m8n'):name}`));
const fixtures=[['instrument','instruments','SAM_DEFAULT.m8i','readInstrument'],['song','songs','DEFAULT.m8s','readSong'],['scale','scales','DEFAULT.m8n','readScale'],['theme','themes','DEFAULT.m8t','readTheme']];
for(const range of ['6.5.x','6.6.x'])for(const [kind,folder,name,reader] of fixtures)test(`${reader} and readM8 agree for ${range}`,()=>{
 const input=bytes(range,folder,name),original=Buffer.from(input),parsed=api.parseM8(input);
 const doc=api[reader](input),any=api.readM8(input);
 const sourceBytes=kind==='instrument'?original.subarray(14,229):original;
 assert.deepEqual(doc,any);assert.equal('kind' in doc,false);assert.equal(doc.metadata.kind,kind==='instrument'?undefined:kind);
 assert.equal(doc.metadata.schemaVersion,parsed.schemaVersion);
 assert.deepEqual(doc.metadata.compatibleFirmware,kind==='instrument'?undefined:parsed.compatibleFirmware);
 assert.equal('schemaVersion' in doc,false);assert.equal('firmwareVersion' in doc.metadata,false);
 assert.deepEqual(Buffer.from(doc.metadata.source.bytes),sourceBytes);
 input.fill(0);assert.deepEqual(Buffer.from(doc.metadata.source.bytes),sourceBytes);
 const a=doc.metadata.source.bytes,b=doc.metadata.source.bytes;assert.notEqual(a,b);a.fill(0);assert.deepEqual(Buffer.from(b),sourceBytes);
 assert.throws(()=>{doc.metadata.kind='other'},TypeError);
 assert.throws(()=>{doc.metadata.schemaVersion='0.0.0'},TypeError);
 if(kind!=='instrument')assert.throws(()=>doc.metadata.compatibleFirmware.push('0.0.x'),TypeError);
 assert.throws(()=>{doc.metadata.source.bytes=new Uint8Array()},TypeError);
 const visited=new WeakSet();
 function check(value){
  if(!value||typeof value!=='object'||value instanceof Uint8Array||visited.has(value))return;
  visited.add(value);assert.ok(Object.isFrozen(value));
  assert.ok(!('raw' in value));assert.ok(!('_io' in value));assert.ok(!('_parent' in value));assert.ok(!('_root' in value));
  for(const key of Object.keys(value)){
   const child=value[key];
   if(child instanceof Uint8Array){const before=Buffer.from(child);child.fill(0xa5);assert.deepEqual(Buffer.from(value[key]),before);}
   else check(child);
  }
 }
 check(doc);
});
for(const [prefix,type] of [['NONE','none'],['SAM','sampler'],['WAV','wavsynth'],['MAC','macrosynth'],['FM','fm_synth'],['HYP','hypersynth'],['EXT','external'],['MID','midi_out']])test(`readInstrument dispatches ${type}`,()=>{
 const doc=api.readInstrument(bytes('6.6.x','instruments',`${prefix}_DEFAULT.m8i`));
 assert.equal(doc.type,type);assert.equal(doc.metadata.kind,undefined);
 assert.throws(()=>{doc.type='sampler'},TypeError);
 if(type==='none')assert.equal('parameters' in doc,false);
 else {assert.ok(doc.parameters);assert.throws(()=>{doc.parameters={}},TypeError);assert.equal(typeof fxs(doc.table.rows[0])[0].value,'number');}
});
test('nested readable parameters and arrays remain immutable',()=>{
 const doc=api.readInstrument(bytes('6.5.x','instruments','SAM_PARAMS.m8i'));
 assert.equal(doc.parameters.playMode.label,'OSC PP');
 assert.throws(()=>{doc.parameters.playMode.label='bad'},TypeError);
 doc.filter.cutoff=0;assert.equal(doc.filter.cutoff,0);
 assert.throws(()=>{doc.filter={}},TypeError);
 assert.throws(()=>{doc.modulators[0].destination.value=0},TypeError);
 assert.throws(()=>doc.table.rows.pop(),TypeError);

});
test('embedded resources have no fabricated file envelope',()=>{
 const doc=api.readSong(bytes('6.5.x','songs','INST_MODS_FX.m8s'));
 assert.equal(doc.instruments[0].metadata.source.bytes.length,215);assert.equal(doc.scales[0].metadata.source,undefined);
 assert.equal(doc.instruments[0].metadata.schemaVersion,'6.0.1');
 assert.ok(doc.instruments[0] instanceof api.Instrument);assert.ok(doc.scales[0] instanceof api.Scale);
 assert.equal(doc.phrases[0].resolveFX(0,fxSlot(0)).command.label,'EA1');
 assert.equal(fxs(doc.phrases[0].rows[0])[0].value,255);
 assert.throws(()=>{doc.instruments[0].type='none'},TypeError);
 assert.throws(()=>doc.instruments.splice(0,1),TypeError);
 assert.ok(doc instanceof api.Song);assert.ok(doc.phrases[0] instanceof api.Phrase);
});
test('typed readers reject every other file kind with a structured error',()=>{
 for(const [kind,, ,reader] of fixtures)for(const [other,folder,name] of fixtures){
  if(kind!==other)assert.throws(()=>api[reader](bytes('6.5.x',folder,name)),e=>e instanceof api.M8ReadError&&e.code==='WRONG_FILE_KIND');
 }
});
test('public readers retain parser failures and do not accept trailing data',()=>{
 const input=bytes('6.5.x','instruments','SAM_DEFAULT.m8i');
 for(const read of [api.readM8,api.readInstrument]){
  assert.throws(()=>read(input.subarray(0,20)),e=>e.code==='INVALID_FILE');
  assert.throws(()=>read(Buffer.concat([input,Buffer.from([0])])),e=>e.code==='TRAILING_BYTES');
 }
});

test('classes support instanceof across standalone and embedded domain objects',()=>{
 const classes={none:api.None,sampler:api.Sampler,wavsynth:api.Wavsynth,macrosynth:api.Macrosynth,fm_synth:api.FMSynth,hypersynth:api.Hypersynth,external:api.External,midi_out:api.MIDIOut};
 for(const [prefix,type] of [['NONE','none'],['SAM','sampler'],['WAV','wavsynth'],['MAC','macrosynth'],['FM','fm_synth'],['HYP','hypersynth'],['EXT','external'],['MID','midi_out']]){
  const doc=api.readInstrument(bytes('6.6.x','instruments',`${prefix}_DEFAULT.m8i`));
  assert.ok(doc instanceof api.Instrument);assert.ok(doc instanceof classes[type]);
  if(type!=='none') { assert.ok(doc.table instanceof api.Table);for(const m of doc.modulators)assert.ok(m instanceof api.Modulator); }
 }
 const song=api.readSong(bytes('6.5.x','songs','INST_MODS_FX.m8s'));
 for(const [key,klass] of [['mixer',api.Mixer],['effects',api.Effects]])assert.ok(song[key] instanceof klass);
 for(const [key,klass] of [['tables',api.Table],['phrases',api.Phrase],['chains',api.Chain],['grooves',api.Groove],['rows',api.SongRow],['scales',api.Scale],['instruments',api.Instrument]])for(const item of song[key])assert.ok(item instanceof klass);
 assert.ok(song.tables[0].rows[0] instanceof api.TableRow);assert.ok(fxs(song.tables[0].rows[0])[0] instanceof api.FX);
 assert.ok(song.phrases[0].rows[0] instanceof api.PhraseRow);assert.ok(song.chains[0].rows[0] instanceof api.ChainRow);
 assert.ok(song.mixer.eq instanceof api.EQ);assert.ok(song.mixer.eq.lowBand instanceof api.EQBand);
 assert.ok(song.midiSettings instanceof api.MIDISettings);
 assert.ok(song.effects.modFx instanceof api.ModFX);assert.ok(song.effects.delay instanceof api.Delay);assert.ok(song.effects.reverb instanceof api.Reverb);
 for(const m of song.instruments.flatMap(i=>i.modulators||[]))assert.ok(m instanceof api.Modulator);
 const theme=api.readTheme(bytes('6.5.x','themes','DEFAULT.m8t'));assert.ok(theme instanceof api.Theme);assert.ok(theme.background instanceof api.Color);
});
test('construction from readable values has no implied source file or version',()=>{
 for(const [folder,name,reader,klass] of [['songs','DEFAULT.m8s','readSong',api.Song],['instruments','SAM_DEFAULT.m8i','readInstrument',api.Sampler],['scales','DEFAULT.m8n','readScale',api.Scale],['themes','DEFAULT.m8t','readTheme',api.Theme]]){
  const loaded=api[reader](bytes('6.5.x',folder,name));
  const {scale,key,metadata,...songValues}=loaded instanceof api.Song?loaded:{};
  const created=loaded instanceof api.Song?fixtureConstruct(api.Song, {...songValues,key:key.value}):new klass(loaded);
  assert.ok(created instanceof klass);assert.equal(created.metadata.source,undefined);assert.equal(created.metadata.schemaVersion,undefined);
  assert.deepEqual(created.metadata.compatibleFirmware,created instanceof api.Instrument?undefined:[]);assert.ok(Object.isFrozen(created));assert.equal('raw' in created,false);
 }
});
test('constructors copy caller-owned values and optional source bytes',()=>{
 const loaded=api.readScale(bytes('6.5.x','scales','DEFAULT.m8n'));
 const values=require('../dist/src/models').scaleStateOf(loaded);
 const source=new Uint8Array([1,2,3]);
 const scale=require('../dist/src/models').scaleFromValues(values,{compatibleFirmware:[],source:{bytes:source}});
 values.intervals[0].offset=999;source.fill(0);
 assert.equal(scale.intervals[0].offset,loaded.intervals[0].offset);
 assert.deepEqual([...scale.metadata.source.bytes],[1,2,3]);
 assert.ok(scale.intervals[0] instanceof api.ScaleInterval);
});

test('all fixture values survive the class boundary without raw/parser records',()=>{
 const {targets,fixtureFiles}=require(path.join(root,'tools/firmware-targets'));
 const {createInstrument}=require('../dist/src/song');
 const clean=value=>{
  if(!value||typeof value!=='object')return value;
  if(value instanceof api.TableRow || value instanceof api.PhraseRow){const {fx1,fx2,fx3,...fields}=value;value={...fields,fx:[fx1,fx2,fx3]};}
  if(value instanceof api.Mixer)value=require('../dist/src/models').mixerStateOf(value);
  if(value instanceof api.MIDIMapping)value=require('../dist/src/models').midiMappingStateOf(value);
  if(value instanceof api.MIDISettings){const {input,...rest}=value;value={...rest,trackInput:Object.values(input.tracks),mode:input.mode,programChange:input.programChange};}
  if(value instanceof api.Song){const {scale,scaleIndex,key,midiSettings,...fields}=value;value={...fields,midi:midiSettings,scale:{index:scaleIndex,key,name:scale.name}};}
  if(value instanceof api.HypersynthParameters)value={...require('../dist/src/models').hypersynthStoredValues(value),shape:value.shape};
  if(value instanceof api.MIDIOutParameters){const {cca, ccb, ccc, ccd, cce, ccf, ccg, cch, cci, ccj,...fields}=value;value={...fields,customCcs:[cca, ccb, ccc, ccd, cce, ccf, ccg, cch, cci, ccj]};}
 if(value instanceof api.ExternalParameters){const {cca,ccb,ccc,ccd,...fields}=value;value={...fields,customCcs:[cca,ccb,ccc,ccd]};}
  if(value instanceof api.SamplerParameters){const {sliceLabel,...fields}=value;value=fields;}
  if(value instanceof api.ModFX || value instanceof api.Delay || value instanceof api.Reverb)value=require('../dist/src/models').effectStateOf(value);
  if(value instanceof api.Color)value=require('../dist/src/models').colorStateOf(value);
  if(value instanceof api.Scale)value=require('../dist/src/models').scaleStateOf(value);
  if(value instanceof api.EQBand)value=require('../dist/src/models').eqBandStateOf(value);
  if(value instanceof api.SongRow)value=require('../dist/src/models').songRowStateOf(value);
  if(value instanceof Uint8Array)return [...value];
  if('command' in value && 'value' in value)return {command:value.command===null?255:typeof value.command==='number'?value.command:value.command.value,value:value.value};
  if(Array.isArray(value))return value.map(clean);
  return Object.fromEntries(Object.entries(value).filter(([key])=>!['raw','schemaVersion','metadata'].includes(key) && !(value[key] === null && ((value.type === 'none' && ['transpose','tableTick','eqIndex','table','modulators','filter','amplifier','mixer'].includes(key)) || (value.type === 'midi_out' && ['filter','amplifier','mixer'].includes(key))))).map(([key,child])=>[key,clean(child)]));
 };
 const seenMods=new Set();
 for(const target of Object.values(targets))for(const filename of fixtureFiles(target)){
  const input=fs.readFileSync(filename),parsed=api.parseM8(input),doc=api.readM8(input);
  let expected;
  if(parsed.kind==='song'){const {type,project,eqs,mixer,effects,...v}=songView(parsed);
   expected={...v,...project,directory:parsed.data.directory.path,eqs:eqs.instrument,mixer:{...mixer,eq:eqs.mix},effects:{
    modFx:{...effects.modFx,eq:eqs.modFx},delay:{...effects.delay,eq:eqs.delay},reverb:{...effects.reverb,eq:eqs.reverb}}};}
  else if(parsed.kind==='instrument')expected=createInstrument({schemaVersion:parsed.schemaVersion,instrument:parsed.data.instrument,table:parsed.data.table});
  else expected=parsed.kind==='scale'?scaleView(parsed):themeView(parsed).colors;
  const actualValues=clean(doc),expectedValues=clean(expected);
  assert.deepEqual(Object.keys(actualValues).sort(),Object.keys(expectedValues).sort(),filename);
  for(const key of Object.keys(expectedValues))if(!require('node:util').isDeepStrictEqual(actualValues[key],expectedValues[key]))
    assert.fail(`${filename}: mismatched ${key}`);
  const visit=value=>{
   if(!value||typeof value!=='object'||value instanceof Uint8Array)return;
   assert.equal('raw' in value,false,filename);
   if(value instanceof api.Modulator)seenMods.add(value.type);
   for(const [key,child] of Object.entries(value))if(key!=='metadata')visit(child);
  };visit(doc);
 }
 assert.deepEqual([...seenMods].sort(),['ahd_env','adsr_env','drum_env','lfo','trig_env','tracking'].sort());
});

test('song-wide settings belong directly to Song and class names preserve acronyms',()=>{
 const input=bytes('6.5.x','songs','PROJECT.m8s');
 const song=api.readSong(input),project=songView(api.parseM8(input)).project;
 assert.equal('project' in song,false);assert.equal(api.Project,undefined);
 for(const key of ['name','tempo','transpose','groove'])assert.equal(song[key],project[key]);
 assert.equal(song.scaleIndex,project.scale.index);assert.deepEqual(song.key,project.scale.key);assert.equal(song.scale,song.scales[song.scaleIndex]);
 assert.deepEqual(song.liveQuantize,project.liveQuantize);
 assert.ok(song.midiSettings instanceof api.MIDISettings);
 song.tempo=100;assert.equal(song.tempo,100);
 for(const name of ['FMSynth','MIDIOut','MIDISettings','MIDIMapping','AHDEnvelope','ADSREnvelope','LFO','FX','ModFX','EQ','EQBand','Tracking','ScaleInterval'])assert.equal(api[name].name,name);
 for(const name of ['FmSynth','MidiOut','MidiSettings','MidiMapping','AhdEnvelope','AdsrEnvelope','Lfo','Fx','ModFx','Eq','EqBand','EqBank','TrackingModulator','ScaleStep'])assert.equal(api[name],undefined);
 const scale=api.readScale(bytes('6.5.x','scales','DEFAULT.m8n'));
 assert.ok(scale.intervals[0] instanceof api.ScaleInterval);
});

test('instrument EQ array and owned global EQs preserve storage values and independent ownership',()=>{
 assert.equal(api.EQBank,undefined);
 const plain=value=>JSON.parse(JSON.stringify(value, (key,value)=>key==='raw'?undefined:value instanceof api.EQBand?require('../dist/src/models').eqBandStateOf(value):value));
 for(const range of ['6.5.x','6.6.x']){
  const input=bytes(range,'songs','DEFAULT.m8s'),song=api.readSong(input),old=songView(api.parseM8(input));
  assert.ok(Array.isArray(song.eqs));assert.equal(song.eqs.length,128);
  for(let i=0;i<128;i++){
   assert.ok(song.eqs[i] instanceof api.EQ);assert.deepEqual(plain(song.eqs[i]),plain(old.eqs.instrument[i]));
  }
  for(const [owner,key] of [[song.mixer,'mix'],[song.effects.modFx,'modFx'],[song.effects.delay,'delay'],[song.effects.reverb,'reverb']]){
   assert.ok(owner.eq instanceof api.EQ);assert.ok(owner.eq.lowBand instanceof api.EQBand);
   assert.deepEqual(plain(owner.eq),plain(old.eqs[key]));
   owner.eq.lowBand.gain=1;assert.equal(owner.eq.lowBand.gain,1);owner.eq=song.eqs[0];assert.notEqual(owner.eq,song.eqs[0]);assert.deepEqual(plain(owner.eq),plain(song.eqs[0]));
  }
  assert.throws(()=>song.eqs.pop(),TypeError);
  assert.throws(()=>{song.eqs[0]=song.mixer.eq},TypeError);
  const created=fixtureConstruct(api.Song, song);
  assert.deepEqual(plain(created.eqs),plain(song.eqs));
  assert.deepEqual(plain(created.mixer.eq),plain(song.mixer.eq));
  assert.equal(created.metadata.source,undefined);
  for(const [Class,owner] of [[api.Mixer,song.mixer],[api.ModFX,song.effects.modFx],[api.Delay,song.effects.delay],[api.Reverb,song.effects.reverb]]){
   const copy=new Class(owner);assert.ok(copy.eq instanceof api.EQ);assert.deepEqual(plain(copy.eq),plain(owner.eq));
  }
 }
});
