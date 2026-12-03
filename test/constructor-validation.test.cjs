'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const api=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(kind,name)=>api.readM8(fs.readFileSync(path.join(root,'fixtures/6.6.x',kind,name)));
const song=read('songs','DEFAULT.m8s'),sampler=read('instruments','SAM_DEFAULT.m8i');
const songValues=()=>{const {scale,key,metadata:_sourceMetadata,...v}=song;return {...v,key:key.value};};
const bad=(fn,field)=>assert.throws(fn,e=>e instanceof api.M8ValidationError&&e.code==='INVALID_VALUE'&&diagnosticLocation(e).includes(field));
const clone=x=>structuredClone(x);
// Computed sliceLabel is not part of the legacy nested storage input contract.
const samplerParameters=()=>{const {sliceLabel,modeAmountLabel,playMode,...fields}=sampler.parameters;return {...fields,playMode:playMode.value};};
const samplerOptions=(i=sampler)=>{const {type,metadata,filter,amplifier,mixer,...rest}=i;const fields=i.type==='midi_out'?rest:{...rest,filter,amplifier,mixer};return fields;};
const instruments={Wavsynth:'WAV',Macrosynth:'MAC',Sampler:'SAM',FMSynth:'FM',Hypersynth:'HYP',External:'EXT',MIDIOut:'MID'};
test('JavaScript Song constructors reject wrong sizes, sparse arrays and wrong element kinds',()=>{
 for(const key of ['eqs','instruments','tables','phrases','chains','grooves','rows','scales','midiMappings']){
  const original=song[key];
  bad(()=>fixtureConstruct(api.Song, {...songValues(),[key]:original.slice(1)}),`Song.${key}`);
  bad(()=>fixtureConstruct(api.Song, {...songValues(),[key]:[...original,original[0]]}),`Song.${key}`);
  const sparse=Array(original.length);bad(()=>fixtureConstruct(api.Song, {...songValues(),[key]:sparse}),`Song.${key}`);
  const wrong=[...original];wrong[0]=song.mixer;
  bad(()=>fixtureConstruct(api.Song, {...songValues(),[key]:wrong}),`Song.${key}[0]`);
 }
 assert.equal(song.eqs.length,128);assert.equal(song.tables.length,256);
});
test('nested collections enforce their schema counts, even outside a Song',()=>{
 for(const [cls,values,key] of [[api.Table,song.tables[0],'rows'],[api.Phrase,song.phrases[0],'rows'],[api.Chain,song.chains[0],'rows'],[api.Groove,song.grooves[0],'steps'],[api.Scale,song.scales[0],'intervals']]){
  bad(()=>new cls({...cls === api.PhraseRow ? {...values,note:(values.note?.value ?? null)} : cls === api.Scale ? {} : cls === api.Groove ? {ppq:values.ppq} : values,[key]:values[key].slice(1)}),key);
  const wrong=[...values[key]];wrong[0]='bad';bad(()=>new cls({...cls === api.PhraseRow ? {...values,note:(values.note?.value ?? null)} : cls === api.Scale ? {} : cls === api.Groove ? {ppq:values.ppq} : values,[key]:wrong}),key);
 }
 for(const [name,prefix] of Object.entries(instruments)){
  const i=read('instruments',`${prefix}_DEFAULT.m8i`);
  for(const mods of [i.modulators.slice(1),[...i.modulators,i.modulators[0]],Array(4)])bad(()=>new api[name]({...(['Sampler','Wavsynth','Macrosynth','FMSynth','External','MIDIOut','Hypersynth'].includes(name)?samplerOptions(i):i),modulators:mods},{schemaVersion:i.schema.version}),'modulators');
 }
 const fm=read('instruments','FM_DEFAULT.m8i');bad(()=>fixtureConstruct(api.FMSynth, {...samplerOptions(fm),parameters:{algorithm:0,modValues:[0,0,0,0],operators:[]}}),'operators');
 const hyp=read('instruments','HYP_DEFAULT.m8i');bad(()=>fixtureConstruct(api.Hypersynth, {...samplerOptions(hyp),parameters:{...hyp.parameters,chords:[]}}),'parameters');
 const midi=read('instruments','MID_DEFAULT.m8i');bad(()=>fixtureConstruct(api.MIDIOut, {...samplerOptions(midi),parameters:{...midi.parameters,customCcs:[]}}),'customCcs');
});
test('primitive limits reject fractions, wrong types, NaN, infinity and overflow in JavaScript',()=>{
 for(const value of [-1,256,0.5,1e-10,255+1e-9,NaN,Infinity,'12',null])bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),parameters:{...samplerParameters(),start:value}}),'parameters.start');
 for(const value of [NaN,Infinity,-Infinity,3.5e38,'120'])bad(()=>fixtureConstruct(api.Song, {...songValues(),tempo:value}),'tempo');
 const original=song.mixer.eq.lowBand;const band={type:original.type.value,mode:original.mode.value,frequency:original.frequency,gain:original.gain,q:original.q};
 for(const frequency of [-1,65536,1.5])bad(()=>new api.EQBand({...band,frequency}),'frequency');
 for(const gainHundredths of [-32769,32768,0.1])bad(()=>new api.EQBand({...band,gain:gainHundredths/100}),'gain');
 const color=read('themes','DEFAULT.m8t').background;
 bad(()=>new api.Color({r:256,g:color.g,b:color.b}),'r');
 const note=song.scales[0].intervals[0];bad(()=>new api.ScaleInterval({enabled:note.enabled,offset:327.68}),'offset');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),tableTick:256}),'tableTick');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),eqIndex:128}),'eqIndex');
 bad(()=>fixtureConstruct(api.Song, {...songValues(),name:'x'.repeat(13)}),'name');
 bad(()=>fixtureConstruct(api.Song, {...songValues(),name:'bad\0name'}),'name');
});
test('schema boundary values and preserved unknown enum codes remain representable',()=>{
 const original=song.mixer.eq.lowBand;const band={type:original.type.value,mode:original.mode.value,frequency:original.frequency,gain:original.gain,q:original.q};
 for(const gainHundredths of [-32768,32767]){
  const b=require('../dist/src/models').eqBandFromValues({...require('../dist/src/models').eqBandStateOf(original),frequency:65535,q:255,gainHundredths,gain:gainHundredths/100});assert.equal(require('../dist/src/models').eqBandStateOf(b).gainHundredths,gainHundredths);
 }
 const unknown=value=>({known:false,value,id:undefined,label:undefined});
 assert.equal(require('../dist/src/models').eqBandFromValues({...require('../dist/src/models').eqBandStateOf(original),type:unknown(31)}).type.value,31);
 bad(()=>new api.EQBand({...band,type:31}),'type');
 const m=sampler.modulators[0];const Mod=m.constructor;
 bad(()=>new Mod({amount:m.amount,parameters:Object.fromEntries(Object.entries(m.parameters).map(([k,v])=>[k,typeof v==='object'?v.value:v])),destination:15},sampler),'destination');
 bad(()=>new Mod({amount:m.amount,parameters:Object.fromEntries(Object.entries(m.parameters).map(([k,v])=>[k,typeof v==='object'?v.value:v])),destination:16},sampler),'destination');
 for(const start of [0,255])assert.equal(fixtureConstruct(api.Sampler, {...samplerOptions(),parameters:{...samplerParameters(),start}}).parameters.start,start);
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),eqIndex:{kind:'unknown',value:255}}),'eqIndex');
});
test('constructors reject variant and label mismatches before freezing',()=>{
 bad(()=>fixtureConstruct(api.None, sampler),'type');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),type:'wavsynth'}),'type');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),parameters:{...samplerParameters(),warp:0}}),'warp');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),parameters:{...samplerParameters(),playMode:{...sampler.parameters.playMode,label:'WRONG'}}}),'playMode');
 bad(()=>fixtureConstruct(api.Sampler, {...samplerOptions(),modulators:[{...sampler.modulators[0],type:'made_up'},...sampler.modulators.slice(1)]}),'modulators');
 const m=sampler.modulators[0];bad(()=>new m.constructor({destination:m.destination.value,amount:m.amount,parameters:{frequency:0}},sampler),'parameters');
 bad(()=>require('../dist/src/models').eqBandFromValues({...require('../dist/src/models').eqBandStateOf(song.mixer.eq.lowBand),gain:42}),'gain');
 bad(()=>new api.Song({...songValues()}, {source:{bytes:[]}}),'Song.schema');
});
test('every concrete class has a generated runtime contract, all numeric/array fields have bounds or delegated validation',()=>{
 const {constructorShapes:{roots,nodes}}=require('../dist/generated/constructor-shapes');
 const {validationRules}=require('../dist/generated/validation-rules');
 const skip={Song:['instruments.*','tables.*','phrases.*','chains.*','grooves.*','rows.*','scales.*','eqs.*','midiSettings','midiMappings.*','mixer','effects'],Table:['rows.*'],TableRow:['fx.*'],Phrase:['rows.*'],PhraseRow:['fx.*'],Chain:['rows.*'],Scale:['intervals.*'],Theme:['colors'],Effects:['modFx','delay','reverb'],EQ:['lowBand','midBand','highBand']};
 for(const name of Object.keys(roots)){
  if(name==='SongSettings'){assert.equal(api[name],undefined);assert.equal(typeof require('../dist/src/models')[name],'function');}
  else assert.equal(typeof api[name],'function');
  const skips=[...(skip[name]||[]),...(Object.keys(instruments).includes(name)?['table','modulators.*']:[]),...(['Mixer','ModFX','Delay','Reverb'].includes(name)?['eq']:[])];
  function walk(id,p,stack=new Set()){
   if(stack.has(id)||skips.some(s=>p===s||p.startsWith(s+'.')))return;
   const n=nodes[id],r=validationRules[name]||{};
   if(n.kind==='number'||n.kind==='array')assert.ok(r[p]||(p.endsWith('.value')&&r[p.slice(0,-6)]),`${name}.${p} lacks a schema bound`);
   const ns=new Set(stack);ns.add(id);
   if(n.kind==='union')n.items.forEach(x=>walk(x,p,ns));
   if(n.kind==='object')Object.entries(n.fields).forEach(([k,f])=>walk(f.type,p?p+'.'+k:k,ns));
   if(n.kind==='array')walk(n.item,p+'.*',ns);
   if(n.kind==='tuple')n.items.forEach(x=>walk(x,p+'.*',ns));
  }
  walk(roots[name],'');
 }
});

test('firmware-specific COMB enum survives runtime shape validation',()=>{
 const comb=read('songs','MODFX_COMB.m8s');
 assert.equal(comb.effects.modFx.type.id,'comb');
 assert.equal(new api.ModFX(comb.effects.modFx).type.value,3);
});

test('constructor validation and copying consume one stable snapshot of caller values',()=>{
 let reads=0;
 const parameters={...samplerParameters(),get start(){return ++reads===1?255:999;}};
 const created=fixtureConstruct(api.Sampler, {...samplerOptions(),parameters});
 assert.equal(created.parameters.start,255);assert.equal(reads,1);
});

test('cycles and numeric spellings of normalized unset fields are rejected',()=>{
 const value={...songValues()};value.eqs=value;
 bad(()=>fixtureConstruct(api.Song, value),'Song.eqs'); // The invalid bank shape is rejected before recursive storage validation.
 const row=song.phrases[0].rows[0];
 bad(()=>new api.PhraseRow({...row,note:(row.note?.value ?? null),volume:255}),'volume');
 assert.equal(new api.PhraseRow({...row,note:(row.note?.value ?? null),volume:null}).volume,null);
});
