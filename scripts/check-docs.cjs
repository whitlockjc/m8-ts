// Documentation contract checks; generated HTML/JSON are disposable.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const ts=require('typescript');
const project=require('../docs/api-model.json');
const exportsByName=new Map(project.children.map(x=>[x.name,x]));
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile).config;
const parsed=ts.parseJsonConfigFileContent(config,ts.sys,process.cwd());
const program=ts.createProgram(parsed.fileNames,parsed.options);
const checker=program.getTypeChecker();
const source=program.getSourceFile(path.resolve('src/index.ts'));
const exported=checker.getExportsOfModule(checker.getSymbolAtLocation(source));
for(const symbol of exported) assert.ok(exportsByName.has(symbol.name),`Public export missing from reference: ${symbol.name}`);
const expected=require('./public-exports.json');
assert.deepEqual([...exportsByName.keys()].sort(), [...expected.runtime,...expected.types].sort(), 'Documentation must match the reviewed root API');
const constructorInputName = ctor => {
 const type = ctor.signatures[0].parameters[0].type;
 return type.name ?? type.types?.find(t => t.name?.endsWith('Options'))?.name;
};
const documented=x=>!!x?.comment?.summary?.some(s=>s.text.trim()) || x?.signatures?.some(documented) || documentedGetter(x);
function documentedGetter(x){return !!x?.getSignature && documented(x.getSignature);}
const detailed=['MIDIInputParameters','MIDIInputParametersOptions','MixerTrack','MixerTrackOptions','Chain','ChainRow','ChainOptions','ChainRowOptions','TableOptions','TableRowOptions','Phrase','PhraseRow','PhraseOptions','PhraseRowOptions','Hypersynth','HypersynthOptions','None','NoneOptions','MIDIOut','MIDIOutOptions','External','ExternalOptions','FMSynth','FMSynthOptions','Macrosynth','MacrosynthOptions','Wavsynth','WavsynthOptions','Sampler','SamplerOptions','InstrumentOptions','AudioInstrumentOptions','InstrumentModulatorOptions','MIDIMapping','MIDIMappingOptions','MIDIMappingDestinationOptions','MIDIMappingDestination','MIDIMappingRange','MIDISettings','MIDISyncParameters','MIDIRecordingParameters','MIDITrackInputParameters','MIDISettingsOptions','MIDISyncParametersOptions','MIDIRecordingParametersOptions','MIDITrackInputParametersOptions','Effects','EffectsOptions','ModFX','ModFXOptions','Delay','DelayOptions','Reverb','ReverbOptions','MixerSendsParameters','AnalogInputParameters','USBInputParameters','MixerLimiterParameters','MixerDJFilterParameters','MixerOTTParameters','Mixer','MixerOptions','MixerSendsParametersOptions','AnalogInputParametersOptions','USBInputParametersOptions','MixerLimiterParametersOptions','MixerDJFilterParametersOptions','MixerOTTParametersOptions','EQ','EQBand','EQOptions','EQBandOptions','SongRowTrack','SongRowTrackOptions','SongRowTracks','SongTrackNumber','SongRow','SongRowOptions','ModulatorSlots','FXCommandValue','Song','SongOptions','LiveQuantize','MIDIOutParameters','MIDIOutParametersOptions','ExternalParameters','ExternalParametersOptions','CustomCC','CustomCCOptions','HypersynthParameters','HypersynthParametersOptions','HypersynthSchemaVersion','Chord','ChordInterval','ChordOptions','ChordIntervalOptions','FMSynthParameters','FMSynthParametersOptions','FMSynthOperatorParameters','FMSynthOperatorParametersOptions','MacrosynthParameters','MacrosynthParametersOptions','WavsynthParameters','WavsynthParametersOptions','Table','TableRow','FX','Modulator','AHDEnvelope','AHDEnvelopeOptions','AHDEnvelopeParameters','AHDEnvelopeParametersOptions','ADSREnvelope','ADSREnvelopeOptions','ADSREnvelopeParameters','ADSREnvelopeParametersOptions','DrumEnvelope','DrumEnvelopeOptions','DrumEnvelopeParameters','DrumEnvelopeParametersOptions','LFO','LFOOptions','LFOParameters','LFOParametersOptions','TriggerEnvelope','TriggerEnvelopeOptions','TriggerEnvelopeParameters','TriggerEnvelopeParametersOptions','Tracking','TrackingOptions','TrackingParameters','TrackingParametersOptions','SamplerParameters','SamplerParametersOptions','FilterParameters','AmplifierParameters','MixerParameters','FilterParametersOptions','AmplifierParametersOptions','MixerParametersOptions','Scale','ScaleInterval','Theme','Color','ColorOptions','HSVValues','ThemeOptions','ScaleOptions','ScaleIntervalOptions','FileMetadata','InstrumentMetadata','FileSource','M8ValidationError','M8ReadError'];
for(const name of detailed){
 const item=exportsByName.get(name);assert.ok(documented(item),`Missing API description: ${name}`);
 for(const member of item.children||[]){
  if(member.inheritedFrom)continue;
  assert.ok(documented(member),`Missing reviewed member description: ${name}.${member.name}`);
 }
}
const displayExport=exportsByName.get('display');
assert.ok(documented(displayExport),'Missing display module description');
const displayType=displayExport.type?.name==='Readonly'
 ? displayExport.type.typeArguments?.[0] : displayExport.type;
const displayMembers=displayType?.declaration?.children || [];
for(const name of ['hex','decimal','boolean'])
 assert.ok(documented(displayMembers.find(x=>x.name===name)),`Missing display helper description: ${name}`);
for(const name of ['readM8','readSong','readInstrument','readScale','readTheme','parseM8','findSchemaVersion'])assert.ok(documented(exportsByName.get(name)),`Undocumented reader: ${name}`);
for(const name of ['Scale','ScaleInterval','Theme','Color']){
 const members=exportsByName.get(name).children;
 assert.ok(members.every(m=>!m.name.includes('cloneDomain')&&!m.name.includes('hydrateScale')&&!m.name.startsWith('#')),`Internal member leaked from ${name}`);
}
assert.ok(exportsByName.get('Color').children.every(m=>!['hex','display','rDisplay','gDisplay','bDisplay'].includes(m.name)), 'Removed Color display surface leaked into API docs');
for(const name of ['TableState','ChainState','ChainRowState','TableRowState','PhraseState','PhraseRowState','NoneState','MIDIOutState','ExternalState','FMSynthState','MacrosynthState','WavsynthState','SamplerState','MIDIMappingState','midiMappingStateOf','MIDIInputParametersState','MIDISettingsState','MIDISyncParametersState','MIDIRecordingParametersState','MIDITrackInputParametersState','midiSettingsFromValues','EffectsState','ModFXState','DelayState','ReverbState','ModFXParametersState','DelayParametersState','ReverbParametersState','effectsFromValues','MixerSendsParametersState','MixerInputParametersState','MixerLimiterParametersState','MixerDJFilterParametersState','MixerOTTParametersState','MixerState','mixerFromValues','EQState','EQBandState','eqFromValues','eqBandFromValues','eqBandStateOf','SongRowState','songRowStateOf','songRowFromValues','hydrateSongRow','SongState','SongSettings','SongSettingsValues','songFromValues','DomainObject','scaleFromValues','cloneDomain','hydrateScale','hypersynthStoredValues','hypersynthParametersFromValues','hydrateHypersynthParameters','HypersynthParametersState','HypersynthState','HypersynthCurrentChord', 'ChordState', 'hydrateChord'])assert.ok(!exportsByName.has(name),`Internal export leaked: ${name}`);
// All rendered local links, including member anchors, must resolve.
const root=path.resolve('docs/api');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const files=walk(root).filter(f=>f.endsWith('.html'));
const cache=new Map();
const ids=file=>{if(!cache.has(file))cache.set(file,new Set([...fs.readFileSync(file,'utf8').matchAll(/\bid="([^"]*)"/g)].map(m=>m[1])));return cache.get(file);};
let links=0;
for(const file of files){
 const html=fs.readFileSync(file,'utf8');
 for(const [,encoded] of html.matchAll(/\bhref="([^"]*)"/g)){
  const href=encoded.replaceAll('&amp;','&');
  if(!href||/^(?:[a-z]+:|\/\/)/i.test(href))continue;
  const url=new URL(href,'file://'+file);
  const target=decodeURIComponent(url.pathname);
  assert.ok(target.startsWith(root+path.sep),`Link escapes documentation: ${href}`);
  assert.ok(fs.existsSync(target),`Broken link in ${path.relative(root,file)}: ${href}`);
  if(url.hash&&target.endsWith('.html'))assert.ok(ids(target).has(decodeURIComponent(url.hash.slice(1))),`Broken anchor in ${path.relative(root,file)}: ${href}`);
  links++;
 }
}

assert.ok(!exportsByName.get('Theme').children.some(m=>m.name==='colors'), 'Removed Theme.colors wrapper leaked into docs');

// Public Instrument docs must describe the actual classes, not expand factory types.
for (const name of ['None','Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External','MIDIOut']) {
 const cls=exportsByName.get(name);
 assert.equal(cls.extendedTypes?.length,1, `${name} must have one named base`);
 assert.equal(cls.extendedTypes[0].name,'Instrument',`${name} hierarchy leaked implementation types`);
 const ctor=cls.children.find(x=>x.name==='constructor');
 assert.equal(constructorInputName(ctor),`${name}Options`,`${name} constructor must use named inputs`);
 for(const member of cls.children||[])if(!member.inheritedFrom)assert.ok(documented(member),`Missing instrument member description: ${name}.${member.name}`);
 if(!['None','MIDIOut'].includes(name))for(const [field,type] of [['filter','FilterParameters'],['amplifier','AmplifierParameters'],['mixer','MixerParameters']]){
  const member=cls.children.find(x=>x.name===field);
  assert.equal((member.getSignature?.type ?? member.type).name,type,`${name}.${field} must reference its class`);
 }
 if(name!=='None') {
  const member=cls.children.find(x=>x.name==='parameters');
  assert.equal((member.getSignature?.type ?? member.type).name,`${name}Parameters`);
 }
}

assert.ok(!exportsByName.get('ExternalParameters').children.some(m=>m.name==='customCcs'), 'External customCcs wrapper leaked into docs');

assert.ok(!exportsByName.has('MIDIOutCustomCC'), 'Obsolete MIDI-specific CC class exported');
assert.ok(!exportsByName.has('MIDIOutCustomCCValues'), 'Obsolete MIDI-specific CC inputs exported');

// Repeated inferred catalogs once produced multi-megabyte pages and stalled browsers.
// Budget every page, including newly exported input types and legacy adapters.
const oversized=[];
for(const file of files) {
 const html=fs.readFileSync(file,'utf8');
 const bytes=Buffer.byteLength(html);
 const elements=[...html.matchAll(/<[a-zA-Z][\w:-]*(?=[\s/>])/g)].length;
 if(bytes>384*1024 || elements>9000)
  oversized.push(`${path.relative(root,file)}: ${bytes} bytes, ${elements} elements`);
}
assert.equal(oversized.length,0,`API page budget exceeded (384 KiB / 9000 elements). Use named declarations instead of repeated inline types:\n${oversized.join('\n')}`);
for(const [name,input] of [['Chain','ChainOptions'],['ChainRow','ChainRowOptions'],['Phrase','PhraseOptions'],['PhraseRow','PhraseRowOptions'],['Effects','EffectsOptions']]) {
 const ctor=exportsByName.get(name).children.find(x=>x.name==='constructor');
 assert.equal(constructorInputName(ctor),input,`${name} must retain named constructor inputs`);
}

console.log(`Documentation verified: ${exported.length} public exports, ${detailed.length} detailed API contracts, ${files.length} HTML pages, ${links} local links.`);

assert.ok(exportsByName.get('EQBand').children.every(m=>!['display','gainHundredths'].includes(m.name)), 'Storage/display fields leaked into EQBand docs');

for (const [property,type] of [['sends','MixerSendsParameters'],['limiter','MixerLimiterParameters'],['djFilter','MixerDJFilterParameters'],['ott','MixerOTTParameters']]) {
 const member=exportsByName.get('Mixer').children.find(x=>x.name===property);
 assert.equal((member.getSignature?.type ?? member.type).name,type,`Mixer.${property} must link to its named parameter class`);
}

for(const name of ['Mixer','ModFX','Delay','Reverb']) {
 const member=exportsByName.get(name).children.find(x=>x.name==='eq');
 assert.equal(member.getSignature.type.name,'EQ',`${name}.eq getter must link to EQ`);
 assert.equal(member.setSignature.parameters[0].type.name,'EQ',`${name}.eq setter must accept EQ`);
}

for(const name of ['ModFX','Delay','Reverb']) {
 const cls=exportsByName.get(name);
 assert.ok(!cls.children.some(x=>x.name==='parameters'),`${name} controls must be direct`);
 assert.ok(!cls.children.some(x=>x.name==='display'),`${name} uses shared formatting`);
 assert.equal(constructorInputName(cls.children.find(x=>x.name==='constructor')),name+'Options');
}

assert.ok(exportsByName.get('MIDIMapping').children.every(m=>!['raw','display'].includes(m.name)), 'Mapping storage/display snapshots leaked into public docs');

assert.equal(constructorInputName(exportsByName.get('Sampler').children.find(x=>x.name==='constructor')),'SamplerOptions');

assert.equal(constructorInputName(exportsByName.get('Wavsynth').children.find(x=>x.name==='constructor')),'WavsynthOptions');

assert.equal(constructorInputName(exportsByName.get('Macrosynth').children.find(x=>x.name==='constructor')),'MacrosynthOptions');

assert.equal(constructorInputName(exportsByName.get('FMSynth').children.find(x=>x.name==='constructor')),'FMSynthOptions');

assert.equal(constructorInputName(exportsByName.get('External').children.find(x=>x.name==='constructor')),'ExternalOptions');

assert.equal(constructorInputName(exportsByName.get('MIDIOut').children.find(x=>x.name==='constructor')),'MIDIOutOptions');

assert.equal(constructorInputName(exportsByName.get('None').children.find(x=>x.name==='constructor')),'NoneOptions');

assert.equal(constructorInputName(exportsByName.get('Hypersynth').children.find(x=>x.name==='constructor')),'HypersynthOptions');

for(const name of ["ModFXParameters", "ModFXParametersOptions", "DelayParameters", "DelayParametersOptions", "ReverbParameters", "ReverbParametersOptions"]) assert.ok(!exportsByName.has(name), `Retired effect type leaked: ${name}`);
for(const name of ['Delay','Reverb','ModFX']) assert.ok(!exportsByName.get(name).children.some(x=>x.name==='parameters'), `${name} must expose controls directly`);

assert.ok(!exportsByName.get('Mixer').children.some(m=>['ottDetails','volume','trackVolumes','setTrackVolume'].includes(m.name)), 'Removed Mixer track APIs leaked into documentation');

const mappingDestination = exportsByName.get('MIDIMapping').children.find(m=>m.name==='destination');
assert.equal(mappingDestination.getSignature.type.name,'MIDIMappingDestination');
assert.equal(mappingDestination.setSignature.parameters[0].type.name,'MIDIMappingDestinationOptions');

for (const name of ['lowBand','midBand','highBand']) {
 const member=exportsByName.get('EQ').children.find(m=>m.name===name);
 assert.equal(member.getSignature.type.name,'EQBand');
 assert.equal(member.setSignature.parameters[0].type.name,'EQBand');
}

for (const [name,type] of [['modFx','ModFX'],['delay','Delay'],['reverb','Reverb']]) {
 const member=exportsByName.get('Effects').children.find(m=>m.name===name);
 assert.equal(member.getSignature.type.name,type);
 assert.equal(member.setSignature.parameters[0].type.name,type);
}

const songMixer=exportsByName.get('Song').children.find(m=>m.name==='mixer');
assert.equal(songMixer.getSignature.type.name,'Mixer');
assert.equal(songMixer.setSignature.parameters[0].type.name,'Mixer');

const songEffects=exportsByName.get('Song').children.find(m=>m.name==='effects');
assert.equal(songEffects.getSignature.type.name,'Effects');
assert.equal(songEffects.setSignature.parameters[0].type.name,'Effects');

const songMIDI=exportsByName.get('Song').children.find(m=>m.name==='midiSettings');
assert.equal(songMIDI.getSignature.type.name,'MIDISettings');
assert.equal(songMIDI.setSignature.parameters[0].type.name,'MIDISettings');
assert.ok(!exportsByName.get('Song').children.some(m=>m.name==='midi'));
assert.ok(exportsByName.get('SongOptions').children.some(m=>m.name==='midiSettings'));
assert.ok(!exportsByName.get('SongOptions').children.some(m=>m.name==='midi'));

for(const name of ['syncIn','syncOut']) {
 const accessor=exportsByName.get('MIDISettings').children.find(m=>m.name===name);
 assert.equal(accessor.getSignature.type.name,'MIDISyncParameters');
 assert.equal(accessor.setSignature.parameters[0].type.name,'MIDISyncParameters');
}

const midiRecording=exportsByName.get('MIDISettings').children.find(m=>m.name==='recording');
assert.equal(midiRecording.getSignature.type.name,'MIDIRecordingParameters');
assert.equal(midiRecording.setSignature.parameters[0].type.name,'MIDIRecordingParameters');

const midiInput=exportsByName.get('MIDISettings').children.find(m=>m.name==='input');
assert.equal(midiInput.getSignature.type.name,'MIDIInputParameters');
assert.equal(midiInput.setSignature.parameters[0].type.name,'MIDIInputParameters');

const mixerSends=exportsByName.get('Mixer').children.find(m=>m.name==='sends');
assert.equal(mixerSends.getSignature.type.name,'MixerSendsParameters');
assert.equal(mixerSends.setSignature.parameters[0].type.name,'MixerSendsParameters');

for(const [name,property] of [['AnalogInputParameters','sends'],['AnalogInputParameters','dualMonoSends'],['USBInputParameters','sends']]) {
 const member=exportsByName.get(name).children.find(m=>m.name===property);
 assert.equal(member.getSignature.type.name,'MixerSendsParameters');
 assert.equal(member.setSignature.parameters[0].type.name,'MixerSendsParameters');
}

const mixerInputs=exportsByName.get('Mixer').children.find(m=>m.name==='inputs');
assert.equal(mixerInputs.flags.isReadonly,true);
for(const [name,type] of [['analog','AnalogInputParameters'],['usb','USBInputParameters']]) {
 const member=mixerInputs.type.declaration.children.find(m=>m.name===name);
 assert.equal(member.type.name,type);
 assert.ok(!member.flags.isReadonly);
}

const mixerLimiter=exportsByName.get('Mixer').children.find(m=>m.name==='limiter');
assert.equal(mixerLimiter.getSignature.type.name,'MixerLimiterParameters');
assert.equal(mixerLimiter.setSignature.parameters[0].type.name,'MixerLimiterParameters');

const mixerDJFilter=exportsByName.get('Mixer').children.find(m=>m.name==='djFilter');
assert.equal(mixerDJFilter.getSignature.type.name,'MixerDJFilterParameters');
assert.equal(mixerDJFilter.setSignature.parameters[0].type.name,'MixerDJFilterParameters');

const mixerOTT=exportsByName.get('Mixer').children.find(m=>m.name==='ott');
assert.equal(mixerOTT.getSignature.type.name,'MixerOTTParameters');
assert.equal(mixerOTT.setSignature.parameters[0].type.name,'MixerOTTParameters');

for(const name of ['Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External','MIDIOut']) {
 const member=exportsByName.get(name).children.find(m=>m.name==='table');
 assert.equal(member.getSignature.type.name,'Table');
 assert.equal(member.setSignature.parameters[0].type.name,'Table');
}
assert.ok(!exportsByName.get('None').children.find(m=>m.name==='table').setSignature);

for(const name of ['Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External']) {
 const member=exportsByName.get(name).children.find(m=>m.name==='amplifier');
 assert.equal(member.getSignature.type.name,'AmplifierParameters');
 assert.equal(member.setSignature.parameters[0].type.name,'AmplifierParameters');
}
for(const name of ['None','MIDIOut'])assert.ok(!exportsByName.get(name).children.find(m=>m.name==='amplifier').setSignature);

for(const name of ['Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External']) {
 const member=exportsByName.get(name).children.find(m=>m.name==='filter');
 assert.equal(member.getSignature.type.name,'FilterParameters');
 assert.equal(member.setSignature.parameters[0].type.type,'union');
 assert.ok(member.setSignature.parameters[0].type.types.every(t=>t.name==='FilterParameters'));
}
for(const name of ['None','MIDIOut'])assert.ok(!exportsByName.get(name).children.find(m=>m.name==='filter').setSignature);

for(const name of ['Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External']) {
 const member=exportsByName.get(name).children.find(m=>m.name==='mixer');
 assert.equal(member.getSignature.type.name,'MixerParameters');
 assert.equal(member.setSignature.parameters[0].type.name,'MixerParameters');
}
for(const name of ['None','MIDIOut'])assert.ok(!exportsByName.get(name).children.find(m=>m.name==='mixer').setSignature);

const samplerParameters=exportsByName.get('Sampler').children.find(m=>m.name==='parameters');
assert.equal(samplerParameters.getSignature.type.name,'SamplerParameters');
assert.equal(samplerParameters.setSignature.parameters[0].type.name,'SamplerParameters');

const wavsynthParameters=exportsByName.get('Wavsynth').children.find(m=>m.name==='parameters');
assert.equal(wavsynthParameters.getSignature.type.name,'WavsynthParameters');
assert.equal(wavsynthParameters.setSignature.parameters[0].type.name,'WavsynthParameters');

const macrosynthParameters=exportsByName.get('Macrosynth').children.find(m=>m.name==='parameters');
assert.equal(macrosynthParameters.getSignature.type.name,'MacrosynthParameters');
assert.equal(macrosynthParameters.setSignature.parameters[0].type.name,'MacrosynthParameters');

const fmSynthParameters=exportsByName.get('FMSynth').children.find(m=>m.name==='parameters');
assert.equal(fmSynthParameters.getSignature.type.name,'FMSynthParameters');
assert.equal(fmSynthParameters.setSignature.parameters[0].type.name,'FMSynthParameters');

const hypersynthParameters=exportsByName.get('Hypersynth').children.find(m=>m.name==='parameters');
assert.equal(hypersynthParameters.getSignature.type.name,'HypersynthParameters');
assert.equal(hypersynthParameters.setSignature.parameters[0].type.name,'HypersynthParameters');

for (const name of ['External','MIDIOut','AHDEnvelope','ADSREnvelope','DrumEnvelope','LFO','TriggerEnvelope','Tracking']) {
 const member=exportsByName.get(name).children.find(m=>m.name==='parameters');
 assert.equal(member.getSignature.type.name,`${name}Parameters`);
 assert.equal(member.setSignature.parameters[0].type.name,`${name}Parameters`);
}
for (const [name,count] of [['ExternalParameters',4],['MIDIOutParameters',10]]) {
 for(let i=0;i<count;i++) {
  const member=exportsByName.get(name).children.find(m=>m.name===`cc${String.fromCharCode(97+i)}`);
  assert.equal(member.getSignature.type.name,'CustomCC');
  assert.ok(member.setSignature,`${name} named CC must be assignable`);
 }
}
const themeColorAccessors=exportsByName.get('Theme').children.filter(m=>m.getSignature?.type?.name==='Color');
assert.equal(themeColorAccessors.length,13);
for(const member of themeColorAccessors) {
 assert.equal(member.setSignature.parameters[0].type.name,'Color');
}

for(const name of ['Mixer','AnalogInputParameters','USBInputParameters'])
 assert.ok(!exportsByName.get(name).children.some(m=>m.name==='display'),`${name} uses shared formatting`);
const dualMonoVisibility=exportsByName.get('AnalogInputParameters').children.find(m=>m.name==='dualMonoSendsVisible');
assert.equal(dualMonoVisibility.getSignature.type.name,'boolean');
assert.equal(dualMonoVisibility.setSignature,undefined);
for(const name of ['MixerDisplay','AnalogInputDisplay']) assert.ok(!exportsByName.has(name));

assert.ok(!exportsByName.get('ScaleInterval').children.some(m=>m.name==='offsetHundredths'),'Scale interval storage units must stay internal');

const tuneMembers=exportsByName.get('Scale').children;
for(const name of ['tune','tuneDisplay'])assert.ok(tuneMembers.some(x=>x.name===name),`Missing Scale.${name}`);
for(const name of ['tuningHz','tuningHzDisplay','tuningOffsetHz'])assert.ok(!tuneMembers.some(x=>x.name===name),`Removed Scale.${name} remains documented`);

// Verify the generated navigation, not just the configured category order.
const navigationScript = fs.readFileSync(path.join(root, 'assets/navigation.js'), 'utf8');
const encodedNavigation = JSON.parse(navigationScript.slice(navigationScript.indexOf('=') + 1).trim().replace(/;$/, ''));
const navigation = JSON.parse(require('node:zlib').inflateSync(Buffer.from(encodedNavigation, 'base64')));
assert.deepEqual(navigation.map(node => node.text), ['Guides', 'API Reference']);
const guideNodes = navigation[0].children;
assert.equal(guideNodes.length, 11);
assert.ok(guideNodes.some(node => node.text === 'JSON and YAML Files'));
assert.ok(guideNodes.some(node => node.text === 'Schema Context'));
assert.ok(guideNodes.every(node => node.kind === 8388608 && !/audit/i.test(node.text)));
assert.ok(guideNodes.some(node => node.text === 'Editing and Cloning a Song'));
const referenceLeaves = [];
for (const domain of navigation[1].children) {
  if (domain.text === 'Enum Catalogs') continue;
  for (const node of domain.children) {
    if (node.text === 'Supporting Types') {
      assert.ok(node.children.length);
      assert.ok(node.children.every(child => [256, 2097152].includes(child.kind)));
      referenceLeaves.push(...node.children);
    } else {
      assert.ok(![256, 2097152].includes(node.kind), `${node.text} must be grouped as a supporting type`);
      referenceLeaves.push(node);
    }
  }
}
assert.deepEqual(referenceLeaves.map(node => node.text).sort(), [...exportsByName.keys()].sort(),
  'Every public export must appear exactly once in reference navigation');
for (const node of [...guideNodes, ...referenceLeaves]) {
  assert.ok(node.path && fs.existsSync(path.join(root, node.path)), `Missing navigation destination: ${node.text}`);
}
const landing = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.equal([...landing.matchAll(/<h1\b/g)].length, 1, 'Landing page must have one main heading');
assert.ok(!/Prototype API under review|Maintaining this reference|Writing files is not implemented|song-editing-audit/.test(landing),
  'Landing page must not include project maintenance status');

assert.deepEqual(guideNodes.map(node => node.text), [...guideNodes].sort((a, b) =>
  a.text.localeCompare(b.text, 'en', {sensitivity: 'base'})).map(node => node.text),
  'Guides must be alphabetized by their displayed titles');
const domainNames = navigation[1].children.map(node => node.text);
for (const name of ['File Operations', 'Utilities', 'Mixer and Effects', 'Values and Metadata'])
  assert.ok(domainNames.includes(name), `Missing navigation category: ${name}`);
for (const name of ['Readers', 'Low-level parsing', 'Values and metadata', 'Mixer and effects']) assert.ok(!domainNames.includes(name));
assert.ok(!/<pre\b|Example: create a Scale|Low-level records/.test(landing),
  'Landing page should link to guides rather than embed examples');
const homepageSource = fs.readFileSync('docs/README.md', 'utf8');
const guideLabels = [...homepageSource.split('## API Reference')[0].matchAll(/^- \[([^\]]+)\]/gm)].map(match => match[1]);
assert.deepEqual(guideLabels, guideNodes.map(node => node.text), 'Landing and sidebar guide order must match');

// Equivalent options/copy inputs share one signature; context-dependent overloads remain distinct.
for (const name of ["AHDEnvelopeParameters", "ADSREnvelopeParameters", "DrumEnvelopeParameters", "LFOParameters", "TriggerEnvelopeParameters", "TrackingParameters", "TableRow", "Table", "PhraseRow", "Phrase", "ChainRow", "Chain", "MIDISyncParameters", "MIDIRecordingParameters", "MIDIInputParameters", "MIDISettings", "MixerDJFilterParameters", "MixerOTTParameters", "Mixer", "Delay", "Reverb", "EQBand", "FilterParameters", "AmplifierParameters", "SamplerParameters", "WavsynthParameters", "MacrosynthParameters", "FMSynthOperatorParameters", "FMSynthParameters", "Chord", "ExternalParameters", "MIDIOutParameters"]) {
 const ctor=exportsByName.get(name).children.find(m=>m.name==='constructor');
 assert.equal(ctor.signatures.length,1,`${name}: duplicate constructor documentation`);
 const types=ctor.signatures[0].parameters[0].type.types;
 assert.ok(types?.some(t=>t.name===name),`${name}: missing lossless copy input`);
 assert.ok(types?.some(t=>t.name===name+'Options'),`${name}: missing named authoring input`);
}
for (const name of ['ModFX', 'Effects', 'HypersynthParameters', 'CustomCC', 'SongRow', 'None', 'Sampler', 'Wavsynth', 'Macrosynth', 'FMSynth', 'Hypersynth', 'External', 'MIDIOut', 'Song'])
 assert.equal(exportsByName.get(name).children.find(m=>m.name==='constructor').signatures.length,2,`${name}: context-sensitive overloads must remain`);
for (const name of ['Song','Theme']) {
 const ctor=exportsByName.get(name).children.find(m=>m.name==='constructor');
 assert.equal(ctor.signatures[0].parameters[1].type.name,'SchemaOptions',`${name}: schema selection must remain a named reference`);
}

// Catalog references are documentation-only and remain exactly schema-derived.
const catalogSource = fs.readFileSync('generated/catalogs.ts','utf8');
const schemaCatalogData = JSON.parse(catalogSource.slice(catalogSource.indexOf('=')+1).replace(/as const;\s*$/,'').trim());
const catalogDocs = project.documents.filter(doc=>doc.frontmatter?.schemaCatalogs);
const catalogNav = navigation[1].children.find(node=>node.text==='Enum Catalogs');
assert.equal(catalogNav.children.length,catalogDocs.length);
assert.deepEqual(catalogNav.children.map(node=>node.text).sort(),catalogDocs.map(doc=>doc.name).sort());
const escapeCell=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('|','&#124;');
for (const doc of catalogDocs) {
 const keys=doc.frontmatter.schemaCatalogs, entries=schemaCatalogData[keys[0]];
 assert.ok(entries,`Missing canonical catalog ${keys[0]}`);
 for(const key of keys)assert.deepEqual(schemaCatalogData[key],entries,'Deduplicated catalogs must be identical');
 const expectedRows=Object.entries(entries).sort((a,b)=>Number(a[0])-Number(b[0])).map(([value,entry])=>
  `| ${Number(value).toString(16).toUpperCase().padStart(2,'0')} | ${value} | ${escapeCell(entry.id)} | ${escapeCell(entry.label)} |`);
 const content=doc.content.map(part=>part.text).join('');
 assert.deepEqual(content.split('\n').filter(line=>/^\| [0-9A-F]+ \|/.test(line)),expectedRows,`${doc.name}: catalog rows must preserve all values, IDs and labels`);
 const nav=catalogNav.children.find(node=>node.text===doc.name);
 assert.ok(fs.existsSync(path.join(root,nav.path)));
 assert.ok(!exportsByName.has(doc.name),'Catalog pages are not new package exports');
}
const memberType=(cls,name)=>{
 const member=exportsByName.get(cls).children.find(member=>member.name===name);
 return member.type??member.getSignature?.type;
};
const sizes=require('../dist/generated/collection-sizes.js').collectionSizes;
for (const [cls,name,element,length] of [
 ...['chains','phrases','tables','instruments','eqs','scales','grooves','rows'].map(name=>['Song',name,{chains:'Chain',phrases:'Phrase',tables:'Table',instruments:'AnyInstrument',eqs:'EQ',scales:'Scale',grooves:'Groove',rows:'SongRow'}[name],sizes.Song[name]]),
 ['Scale','intervals','ScaleInterval',12],['FMSynthParameters','operators','FMSynthOperatorParameters',4],
]) {
 const type=memberType(cls,name);
 assert.equal(type.name,'FixedTuple',`${cls}.${name} should not repeat elements`);
 assert.equal(type.typeArguments[0].name,element);
 assert.equal(type.typeArguments[1].value,length);
}
const catalogIds=new Set(catalogDocs.map(doc=>doc.id));
function assertCatalogReference(type) {
 if(type.type==='union')return type.types.forEach(assertCatalogReference);
 assert.equal(type.type,'reference');
 assert.ok(catalogIds.has(type.target),`Missing catalog page: ${type.name}`);
}
for (const [cls,member] of [['WavsynthParameters','shape'],['FMSynthParameters','algorithm'],['SamplerParameters','playMode'],['MixerDJFilterParameters','type'],['ModFX','type'],['LFO','destination']]) {
 const type=memberType(cls,member);
 assert.equal(type.name,'EnumValue',`${cls}.${member} should use a compact enum reference`);
 assertCatalogReference(type.typeArguments[0]);
}
const destination=memberType('LFO','destination');
assert.equal(destination.typeArguments[0].type,'union','Keep instrument-specific destination catalogs separate');
assert.equal(memberType('SongRow','bookmarkColor').types.at(-1).value,null,'Preserve unsupported row-color null');

// Inheritance presentation must retain the whole public surface and restrictions.
for (const file of files) assert.ok(!fs.readFileSync(file,'utf8').includes('DomainObject'),`${file}: internal base leaked into consumer docs`);
for (const name of ['None','Sampler','Wavsynth','Macrosynth','FMSynth','Hypersynth','External','MIDIOut']) {
 const cls=exportsByName.get(name), html=fs.readFileSync(path.join(root,'classes',name+'.html'),'utf8');
 for (const method of ['clone','getModulator','setModulator','enableTranspose','disableTranspose']) {
  const member=cls.children.find(member=>member.name===method);
  assert.ok(member,`${name}.${method} must remain public`);
  assert.ok(ids(path.join(root,'classes',name+'.html')).has(method.toLowerCase()));
  assert.ok(html.includes(`Instrument.html#${method.toLowerCase()}`),`${name}.${method} must link to its shared contract`);
 }
 assert.equal(cls.children.find(member=>member.name==='setModulator').signatures.length,7,'Keep every owner-aware overload');
 if (name==='None') {
  assert.equal((html.match(/class="m8-concrete-restriction"/g)||[]).length,4);
  assert.ok(html.includes('Calling this method throws M8ValidationError'));
 }
 for (const field of name==='None'?['name','transpose','tableTick','eqIndex','table','filter','amplifier','mixer','modulators']:name==='MIDIOut'?['filter','amplifier','mixer']:[]) {
  const member=cls.children.find(member=>member.name===field);
  assert.ok(!member.setSignature,`${name}.${field} must stay read-only`);
 }
}
for (const name of ['AHDEnvelope','ADSREnvelope','DrumEnvelope','LFO','TriggerEnvelope','Tracking']) {
 const html=fs.readFileSync(path.join(root,'classes',name+'.html'),'utf8');
 for (const member of ['amount','destination','instrument','clone','resolveDestination'])
  assert.ok(html.includes(`Modulator.html#${member.toLowerCase()}`),`${name}.${member} must retain its shared contract link`);
}
const instrumentHtml=fs.readFileSync(path.join(root,'classes/Instrument.html'),'utf8');
assert.equal((instrumentHtml.match(/Replace a slot atomically, copying parameters into a new owner-bound modulator\./g)||[]).length,1,'Shared overload prose should appear once');
assert.ok(instrumentHtml.includes('m8-overload-contract'));
