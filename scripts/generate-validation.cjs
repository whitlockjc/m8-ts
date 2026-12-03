// Generate runtime constructor shapes from the public TypeScript contracts.
// Binary sizes/ranges are separately sourced from Kaitai by generate.cjs.
const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
module.exports=function(out){
 const base=path.resolve(__dirname,'..');
 const config=ts.readConfigFile(path.join(base,'tsconfig.json'),ts.sys.readFile).config;
 const parsed=ts.parseJsonConfigFileContent(config,ts.sys,base);
 const program=ts.createProgram(parsed.fileNames,parsed.options), checker=program.getTypeChecker();
 const source=program.getSourceFile(path.join(base,'src/models.ts'));
 const module=checker.getSymbolAtLocation(source), nodes=[],memo=new Map();
 function encode(t){
  if (['MixerSendsParameters', 'AnalogInputParameters','USBInputParameters', 'MixerLimiterParameters', 'MixerDJFilterParameters', 'MixerOTTParameters'].includes(t.symbol?.name)) return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name===t.symbol.name+'State')));
  if (['ModFX','Delay','Reverb','Effects'].includes(t.symbol?.name)) return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name===t.symbol.name+'State')));
  if (['MIDIMapping', 'MIDIInputParameters','MIDISettings', 'MIDISyncParameters', 'MIDIRecordingParameters', 'MIDITrackInputParameters'].includes(t.symbol?.name)) return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name===t.symbol.name+'State')));
  if (t.symbol?.name === 'Mixer') return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name==='MixerState')));
  if (['Chain','ChainRow','Phrase','PhraseRow'].includes(t.symbol?.name)) return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name===t.symbol.name+'State')));
  if (t.symbol?.name === 'CustomCC') return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name==='CustomCCState')));
  if (t.symbol?.name === 'Groove') return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name==='GrooveState')));
  if (t.symbol?.name === 'EQ') return encode(checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find(s=>s.name==='EQState')));
  // Nested domain Instruments validate against their complete storage-value input
  // contract, not private state, owner backreferences or instance methods.
  if (['None','Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External','MIDIOut'].includes(t.symbol?.name)) {
   const input = checker.getExportsOfModule(module).find(s => s.name === t.symbol.name+(['None','Hypersynth','Sampler','Wavsynth','Macrosynth','FMSynth','External','MIDIOut'].includes(t.symbol.name) ? 'State' : 'Options'));
   return encode(checker.getDeclaredTypeOfSymbol(input));
  }
  if(t.flags & ts.TypeFlags.TypeParameter){const c=checker.getBaseConstraintOfType(t);if(!c)throw Error('Unbounded constructor type');return encode(c);}
  if(memo.has(t))return memo.get(t);
  const id=nodes.length;memo.set(t,id);nodes.push(null);
  let n;
  if(t.isUnion())n={kind:'union',items:t.types.map(encode)};
  else if(t.flags & ts.TypeFlags.StringLiteral)n={kind:'literal',value:t.value};
  else if(t.flags & ts.TypeFlags.NumberLiteral)n={kind:'literal',value:t.value};
  else if(t.flags & ts.TypeFlags.BooleanLiteral)n={kind:'literal',value:t.intrinsicName==='true'};
  else if(t.flags & (ts.TypeFlags.String | ts.TypeFlags.TemplateLiteral))n={kind:'string'};
  else if(t.flags & ts.TypeFlags.Number)n={kind:'number'};
  else if(t.flags & ts.TypeFlags.Boolean)n={kind:'boolean'};
  else if(t.flags & ts.TypeFlags.Undefined)n={kind:'undefined'};
  else if(t.flags & ts.TypeFlags.Null)n={kind:'literal',value:null};
  else if(t.symbol?.name==='Uint8Array')n={kind:'bytes'};
  else if(checker.isTupleType(t))n={kind:'tuple',items:checker.getTypeArguments(t).map(encode)};
  else if(checker.isArrayType(t) || t.symbol?.name==='ReadonlyArray')n={kind:'array',item:encode(checker.getTypeArguments(t)[0])};
  else if(t.flags & ts.TypeFlags.Object || t.isIntersection()){
   const fields={};
   for(const prop of checker.getPropertiesOfType(t)){
    if(['raw','schemaVersion'].includes(prop.name))continue;
    fields[prop.name]={type:encode(checker.getTypeOfSymbolAtLocation(prop,source)),optional:!!(prop.flags & ts.SymbolFlags.Optional)};
   }
   n={kind:'object',fields};
  }else throw Error(`Unsupported constructor type ${checker.typeToString(t)}`);
  nodes[id]=n;return id;
 }
 const roots={};
 for(const sym of checker.getExportsOfModule(module)){
  if(!(sym.flags & ts.SymbolFlags.Class)||['DomainObject','Instrument','Modulator'].includes(sym.name))continue;
  const signature=checker.getTypeOfSymbolAtLocation(sym,source).getConstructSignatures()[0];
  if(!signature)throw Error(`Missing constructor ${sym.name}`);
  const state = ['Table','MixerTrack','Chain','ChainRow','TableRow','Phrase','PhraseRow','None','Scale','ScaleInterval','Color','Theme','CustomCC','Sampler','Wavsynth','Macrosynth','FMSynth','External','MIDIOut','Hypersynth','HypersynthParameters','Chord','Song','SongRow','EQ','EQBand','Groove','Mixer','MIDIMapping','MIDIInputParameters','MIDISettings','MIDISyncParameters','MIDIRecordingParameters','MIDITrackInputParameters','ModFX','Delay','Reverb','Effects','MixerSendsParameters','AnalogInputParameters','USBInputParameters','MixerLimiterParameters','MixerDJFilterParameters','MixerOTTParameters'].includes(sym.name) && checker.getExportsOfModule(module).find(x => x.name === sym.name+'State');
  roots[sym.name]=encode(state ? checker.getDeclaredTypeOfSymbol(state) : checker.getTypeOfSymbolAtLocation(signature.parameters[0],source));
 }
 fs.writeFileSync(path.join(out,'constructor-shapes.ts'),'// Generated from public constructor types; do not edit.\nexport const constructorShapes: {roots: Record<string, number>; nodes: any[]} = '+'JSON.parse('+JSON.stringify(JSON.stringify({roots,nodes})) +');\n');
};
