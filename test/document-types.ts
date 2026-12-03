import {readM8,readSong,readInstrument,readScale,readTheme,parseM8,Groove,Ppq,Song,Instrument,Sampler,Scale,Theme,LFO} from '../src';

import type {M8File,AnyInstrument,ParsedM8File} from '../src';

const bytes=new Uint8Array();
const song: Song=readSong(bytes);
const instrument: Instrument=readInstrument(bytes);
const specific: AnyInstrument=readInstrument(bytes);
const scale: Scale=readScale(bytes);
const theme: Theme=readTheme(bytes);
const file: M8File=readM8(bytes);
const parsed: ParsedM8File=parseM8(bytes);
if(file instanceof Sampler) {
 const path: string=file.parameters.samplePath;
 // @ts-expect-error Sampler has no Wavsynth size.
 file.parameters.size;
}
if(file instanceof Song) {
 const fx: number=file.phrases[0]!.rows[0]!.fx1.value;
 // @ts-expect-error File kind is readonly metadata.
 file.metadata.kind='theme';
}
if(specific.type==='sampler') { const path: string=specific.parameters.samplePath; }
// @ts-expect-error Nested arrays are readonly.
song.instruments.push(specific);
// @ts-expect-error Nested properties are readonly.
song.instruments[0]!.type='none';
// @ts-expect-error Schema metadata is readonly.
song.metadata.schemaVersion='6.5.0';
// @ts-expect-error Raw records are no longer public.
scale.raw;
// RGB channels support validated editing.
theme.background.r=0;
if(theme.metadata.source) {
 // @ts-expect-error Source bytes property cannot be replaced.
 theme.metadata.source.bytes=bytes;
 theme.metadata.source.bytes.fill(0);
}
// @ts-expect-error Kind is not a root field.
song.kind;
// @ts-expect-error Component schema version is not a root field.
song.instruments[0]!.schemaVersion;
const created: Song=new Song(song);
const createdScale: Scale=new Scale(scale);
const createdTheme: Theme=new Theme(theme);
if(specific instanceof Sampler) {
 const createdSampler: Sampler=new Sampler(specific);
 const mod=specific.modulators[0];
 if(mod instanceof LFO) {const frequency: number=mod.parameters.frequency;}
}
// @ts-expect-error No firmware override/conversion.
readM8(bytes,{firmware:'6.6.x'});

const tempo: number=song.tempo;
const name: string | null=song.name;
// @ts-expect-error Song settings no longer have a Project wrapper.
song.project;
// Song-wide settings support validated editing.
song.tempo=100;

const eqs: readonly import('../src').EQ[]=song.eqs;
const globalEQ: import('../src').EQ=song.mixer.eq;
const effectEQ: import('../src').EQ=song.effects.modFx.eq;
// @ts-expect-error Global EQs no longer belong to the array.
song.eqs.mix;
// @ts-expect-error No bank wrapper for instrument EQs.
song.eqs.instrument;
song.effects.delay.eq=song.effects.reverb.eq;
// @ts-expect-error Instrument EQ collection is immutable.
song.eqs.push(globalEQ);
// @ts-expect-error EQBank is no longer part of the public API.
type RemovedEQBank=import('../src').EQBank;

// Firmware-specific enum members survive catalog unions.
if(song.effects.modFx.type.known && song.effects.modFx.type.id==='comb') {
 const code: 3=song.effects.modFx.type.value;
}
// @ts-expect-error Wrong collection element shape.
new Song({...song,eqs:[instrument]});

// Scale and ScaleInterval editing is validated at runtime; derived state stays readonly.
scale.name='CUSTOM';
scale.tune=442;
scale.intervals[0]!.enable();
scale.intervals[0]!.offset=0.25;
// @ts-expect-error Numeric setter.
scale.tune='442';
// @ts-expect-error Enabled state is read-only.
scale.intervals[0]!.enabled=1;
// @ts-expect-error Derived packed mask.
scale.enabledNotes=0;
// @ts-expect-error Derived tuning offset.
scale.tuningOffsetHz=2;
// @ts-expect-error Storage units are not public.
scale.intervals[0]!.offsetHundredths=25;
// @ts-expect-error Fixed collection.
scale.intervals.pop();
// @ts-expect-error Fixed element identity.
scale.intervals[0]=scale.intervals[1]!;

const authored=new Scale({name:'CUSTOM',tune:442});
const blank=new Scale();
const firstNote: import('../src').ScaleInterval=authored.intervals[0];
const twelve: 12=authored.intervals.length;
const eqCount:128=song.eqs.length;
const instrumentCount:128=song.instruments.length;
const tableCount:256=song.tables.length;
const rowCount:16=song.phrases[0].rows.length;
const fxCount: FX = song.tables[0].rows[0].fx3;
const grooveSteps:16=song.grooves[0].steps.length;
const firstTrack:import('../src').SongRowTrack=song.rows[0].tracks[1];
if(specific.type!=='none') {const modCount:4=specific.modulators.length;}
if(specific.type==='fm_synth') {const operatorCount:4=specific.parameters.operators.length;}
if(specific.type==='hypersynth') {const chordCount:16=specific.parameters.chords.length;}
if(specific.type==='midi_out') {specific.parameters.ccj.cc=null; const cc:number|null=specific.parameters.cca.cc;}
const copiedScale:Scale=authored.clone();
// @ts-expect-error Out-of-range literal index.
authored.intervals[12];
// @ts-expect-error Out-of-range literal index.
song.eqs[128];
// @ts-expect-error Derived fields are not authoring options.
new Scale({enabledNotes:4095});
// @ts-expect-error Metadata is supplied only by file loading, not authoring.
new Scale({metadata:{kind:'scale'}});

const tuningText: string = scale.tuneDisplay;
const enabledText: 'ON' | '--' = scale.intervals[0].enabledDisplay;
const offsetText: string | null = scale.intervals[0].offsetDisplay;
// @ts-expect-error Formatting is derived.
scale.tuneDisplay = '440.00';
// @ts-expect-error Formatting is derived.
scale.intervals[0].enabledDisplay = 'ON';
// @ts-expect-error Formatting is derived.
scale.intervals[0].offsetDisplay = '00.00';
// @ts-expect-error Packed flags are internal.
scale.enabledNotes;
// @ts-expect-error Ambiguous grouped display was removed.
scale.display;

const scaleNoteName: string = scale.noteDisplay(2, 4);
const selectedScaleNoteName: string | null = song.scaleNoteDisplay(2);
// @ts-expect-error A numeric key is required.
scale.noteDisplay(2, 'E');
// @ts-expect-error Standalone Scale requires explicit key context.
scale.noteDisplay(2);
// @ts-expect-error Numeric row index is required.
song.scaleNoteDisplay('2');

const redDisplay: string = display.hex(theme.background.r);
const clonedTheme: Theme = theme.clone();
// @ts-expect-error RGB channels require numbers.
theme.background.r = '32';
theme.background = theme.cursor;
// @ts-expect-error Display text is derived.
theme.background.rDisplay = '20';
// @ts-expect-error Grouped display is replaced by descriptive getters.
theme.background.display;

import {display} from '../src';

const decimalText: string = display.decimal(12, 3);
const boolText: 'ON' | 'OFF' = display.boolean(true);
// @ts-expect-error Numeric values only.
display.hex('FF');
// @ts-expect-error Booleans only.
display.boolean(1);
// @ts-expect-error Helpers cannot be replaced.
display.hex = () => '';

// @ts-expect-error Color has no composite UI display string.
theme.background.hex;


// @ts-expect-error Theme colors are direct properties, with no wrapper.
theme.colors;
// @ts-expect-error Legacy nested constructor input is no longer accepted.
new Theme({colors: theme});


const editableSampler = readInstrument(new Uint8Array()) as Sampler;
editableSampler.name = 'EDIT';
editableSampler.transpose = false;
editableSampler.eqIndex = null;
const numericEQIndex: number | null = editableSampler.eqIndex;
// @ts-expect-error EQ references are numbers or null, never wrapper objects.
editableSampler.eqIndex = {kind: 'unknown', value: 255};
editableSampler.tableTick = 255;
editableSampler.filter.type = 1;
editableSampler.amplifier.limit = 8;
editableSampler.mixer.dry = 128;
const samplerCopy: Sampler = editableSampler.clone();
// Owned filters can be replaced by independently copied instances.
editableSampler.filter = samplerCopy.filter;
// @ts-expect-error Numeric code required; label records are derived.
editableSampler.filter.type = {value: 1, id: 'lowpass', label: 'LOWPASS'};
// @ts-expect-error Transpose edits require booleans.
editableSampler.transpose = 1;
// @ts-expect-error Null names are preserved on read, not authored through setters.
editableSampler.name = null;
// @ts-expect-error Fixed modulator tuples reject a literal out-of-range index.
editableSampler.modulators[4];

// @ts-expect-error Instrument parameters replace the former settings property.
specific.settings;

const recordVersion: string | undefined = specific.metadata.schemaVersion;
// @ts-expect-error Instrument metadata does not duplicate kind.
specific.metadata.kind;
// @ts-expect-error Instrument metadata is source provenance, not firmware targeting.
specific.metadata.compatibleFirmware;
new Sampler(specific as Sampler, {schemaVersion:'6.0.2'});

import {findSchemaVersion} from '../src';

const instrumentSchema: string = findSchemaVersion('6.5.2', 'instrument');
const songSchema: string = findSchemaVersion('6.6.x', 'song');
// @ts-expect-error Firmware selectors are strings.
findSchemaVersion(6.6, 'song');
// @ts-expect-error Kind identifies the file, not the instrument type.
findSchemaVersion('6.6.x', instrument);

import {SamplerParameters} from '../src';

const samplerParameters = new SamplerParameters({modeAmount:128,playMode:0,slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''});
samplerParameters.playMode=9;
samplerParameters.samplePath='/Samples/Kick.wav';
const modeLabel: 'DETUNE'|'STEPS'|'BPM'|null = samplerParameters.modeAmountLabel;
const parametersCopy: SamplerParameters = samplerParameters.clone();
// @ts-expect-error Playback assignments take the stored numeric code.
samplerParameters.playMode=samplerParameters.playMode;
// @ts-expect-error The mode label is derived and read-only.
samplerParameters.modeAmountLabel='DETUNE';
// @ts-expect-error Generic formatting is not duplicated on parameters.
samplerParameters.display;
// @ts-expect-error Sample paths are strings.
samplerParameters.samplePath=0;

import {AHDEnvelope,LFOParameters,TrackingParameters} from '../src';

const editableModulator = new LFO({destination:3,amount:128,parameters:{oscillator:0,trigger:0,frequency:16}}, instrument);
editableModulator.destination=4;
editableModulator.amount=200;
editableModulator.parameters.oscillator=1;
const lfoCopy: LFO = editableModulator.clone();
const lfoParametersCopy: LFOParameters = editableModulator.parameters.clone();
// @ts-expect-error Destination assignments require numeric codes.
editableModulator.destination=editableModulator.destination;
editableModulator.parameters=lfoParametersCopy;
// @ts-expect-error Modulation type cannot change in place.
editableModulator.type='tracking';
// @ts-expect-error The former settings property is removed.
editableModulator.settings;
// @ts-expect-error Destination context must be explicit for direct construction.
new LFO({destination:0,amount:0,parameters:{oscillator:0,trigger:0,frequency:0}});
// @ts-expect-error Parameter shapes must match the modulator variant.
new AHDEnvelope({destination:0,amount:0,parameters:{frequency:0}}, instrument);

const installedLFO: LFO = instrument.setModulator(0, 3, 128, new LFOParameters({oscillator:0, trigger:0, frequency:16}));
const retrieved = instrument.getModulator(0);
if (retrieved instanceof LFO) retrieved.parameters.frequency = 32;
// @ts-expect-error Owner cannot be reassigned.
installedLFO.instrument = instrument;
// @ts-expect-error Plain parameter objects do not identify a modulator class.
instrument.setModulator(0, 3, 128, {oscillator:0, trigger:0, frequency:16});
// @ts-expect-error A retrieved slot can contain any modulator type.
const assumedLFO: LFO = instrument.getModulator(0);

import {None,MIDIOut,Table,FilterParameters,AmplifierParameters} from '../src';

declare const emptyInstrument: None;
declare const midiInstrument: MIDIOut;
declare const samplerInstrument: Sampler;
const emptyFilter: null = emptyInstrument.filter;
const midiFilter: null = midiInstrument.filter;
const samplerFilter: FilterParameters<'sampler'> = samplerInstrument.filter;
const samplerTable: Table = samplerInstrument.table;
const nullableTable: Table | null = instrument.table;
const nullableAmp: AmplifierParameters | null = instrument.amplifier;
// @ts-expect-error NONE cannot edit its name.
emptyInstrument.name = 'EDIT';
// @ts-expect-error NONE cannot edit transpose.
emptyInstrument.transpose = true;
// @ts-expect-error NONE cannot edit tableTick.
emptyInstrument.tableTick = 1;
// @ts-expect-error NONE cannot edit EQ assignment, even null.
emptyInstrument.eqIndex = null;
// @ts-expect-error Unsupported components cannot be replaced.
midiInstrument.filter = samplerInstrument.filter;
// @ts-expect-error MIDI Out has no editable filter fields.
midiInstrument.filter.cutoff = 1;
// @ts-expect-error NONE has no table rows.
emptyInstrument.table.rows;
// @ts-expect-error NONE has no modulation slots.
emptyInstrument.modulators[0];
const installed = samplerInstrument.modulators[0];
installed.amount = 128;

import {FX,TableRow} from '../src';

const editableRow = samplerInstrument.table.rows[0];
editableRow.transpose = 12;
editableRow.volume = null;
const editableFX: FX = editableRow.fx1;
editableFX.command = 0x83;
editableFX.value = 16;
const independentTable: Table = samplerInstrument.table.clone();
const independentRow: TableRow = editableRow.clone();
const independentFX: FX = editableFX.clone();
const commandByte: number = editableFX.command;
// @ts-expect-error FX argument stays numeric.
editableFX.value = {value: 16};
// @ts-expect-error Numeric command setter does not accept labels.
editableFX.command = 'PLY';
// @ts-expect-error Fixed row collection cannot grow.
samplerInstrument.table.rows.push(editableRow);
// @ts-expect-error Fixed FX collection cannot be replaced.
editableRow.fx = [];
// @ts-expect-error Owners cannot be reassigned.
editableFX.instrument = samplerInstrument;
// @ts-expect-error Exactly sixteen rows.
samplerInstrument.table.rows[16];
// @ts-expect-error Exactly three FX slots.
editableRow.fx[3];

const resolution = samplerInstrument.table.resolveFX(0, 'fx1');
if (resolution.status === 'resolved') { const label: string = resolution.command.label; }
// @ts-expect-error Null is not an instrument context.
samplerInstrument.table.resolveFX(0, 'fx1', null);
// @ts-expect-error Context belongs to the container.
editableFX.resolveCommand();

const fxText: string = samplerInstrument.table.fxCommandDisplay(0, 'fx1');
// @ts-expect-error Null is not a display-context override.
samplerInstrument.table.fxCommandDisplay(0, 'fx1', null);

import type {FXCommand} from '../src';

const selectedFXCommand: FXCommand | null = FX.resolveCommand('PLY', samplerInstrument);
const standaloneLabel: string = editableFX.commandDisplay(samplerInstrument);
editableFX.setCommand('play', samplerInstrument);
// @ts-expect-error Context must be an actual Instrument, not its type string.
FX.resolveCommand('PLY', 'sampler');
FX.resolveCommand(0x83, samplerInstrument);
// @ts-expect-error Null is not a display-context override.
editableFX.commandDisplay(null);
// @ts-expect-error Named selection accepts a string.
editableFX.setCommand(0x83, samplerInstrument);

import {WavsynthParameters} from '../src';

const wavParameters = new WavsynthParameters({shape:9,size:32,mult:0,warp:0,scan:0});
wavParameters.shape=69;
wavParameters.scan=255;
const wavCopy: WavsynthParameters = wavParameters.clone();
// @ts-expect-error Shape assignment takes a numeric byte, not a named value.
wavParameters.shape=wavParameters.shape;
// @ts-expect-error Numeric setters reject strings.
wavParameters.size='20';
// Partial construction uses canonical defaults.
new WavsynthParameters({shape:0});

samplerParameters.playMode=SamplerParameters.resolvePlayMode('REPITCH').value;
wavParameters.shape=WavsynthParameters.resolveShape('NOISE').value;
editableModulator.destination=editableModulator.resolveDestination('cutoff').value;
// @ts-expect-error Resolvers reject named-value objects as input.
SamplerParameters.resolvePlayMode(samplerParameters.playMode);
// @ts-expect-error Fixed catalog resolvers are static.
samplerParameters.resolvePlayMode('REPITCH');
// @ts-expect-error No instrument destination catalog exists for None.
None.resolveDestination(0);

// Reviewed component copy constructors retain their concrete types and context.
const copiedAmplifier = new AmplifierParameters(samplerInstrument.amplifier);
const copiedFilter = new FilterParameters(samplerInstrument.filter, 'sampler');
// @ts-expect-error Copy construction still requires a supported audio filter context.
new FilterParameters(samplerInstrument.filter, 'midi_out');

import {MacrosynthParameters,Macrosynth} from '../src';

const macParameters = new MacrosynthParameters({shape:0,timbre:128,color:128,degrade:0,redux:0});
macParameters.shape=MacrosynthParameters.resolveShape('MORSE NOISE').value;
macParameters.timbre=255;macParameters.color=254;macParameters.degrade=253;macParameters.redux=252;
const macCopy: MacrosynthParameters = macParameters.clone();
const macCopyConstructor: MacrosynthParameters = new MacrosynthParameters(macParameters);
// @ts-expect-error Shape setters take numeric codes, not named values.
macParameters.shape=macParameters.shape;
// @ts-expect-error Numeric control setters reject strings.
macParameters.color='80';
// Partial construction uses canonical defaults.
new MacrosynthParameters({shape:0});
declare const macrosynth: Macrosynth;
macrosynth.parameters=macParameters;

import {FMSynthParameters,FMSynthOperatorParameters} from '../src';

const fmOperatorInput = {shape:0,ratio:1,ratioFine:0,level:128,feedback:0,modA:0,modB:0};
const fmParameters = new FMSynthParameters({algorithm:0,operators:[fmOperatorInput,fmOperatorInput,fmOperatorInput,fmOperatorInput],modValues:[0,0,0,0]});
fmParameters.algorithm=FMSynthParameters.resolveAlgorithm(1).value;
fmParameters.operators[0].shape=FMSynthOperatorParameters.resolveShape('SIN').value;
fmParameters.operators[0].modA=FMSynthOperatorParameters.resolveModA('1>LEV')?.value ?? null;
fmParameters.setModValue(0,255);
const fmRatioText: string | null = fmParameters.operators[0].ratioDisplay;
const fmCopy: FMSynthParameters = fmParameters.clone();
// @ts-expect-error Operator collection is fixed and read-only.
fmParameters.operators.push(fmParameters.operators[0]);
// @ts-expect-error Owned operators cannot be replaced.
fmParameters.operators[0]=new FMSynthOperatorParameters(fmOperatorInput);
// @ts-expect-error FM modulation values use a validated setter.
fmParameters.modValues[0]=255;
// @ts-expect-error Four operators are required.
new FMSynthParameters({algorithm:0,operators:[fmOperatorInput],modValues:[0,0,0,0]});
// @ts-expect-error Enum assignment requires a numeric code.
fmParameters.operators[0].modB='1>FBK';
// @ts-expect-error Display is derived.
fmParameters.operators[0].ratioDisplay='99.98';

import {HypersynthParameters,HypersynthParametersOptions} from '../src';

declare const hypInput: HypersynthParametersOptions;
const hypParameters = new HypersynthParameters(hypInput, {schemaVersion: '6.0.2'});
hypParameters.shape=HypersynthParameters.resolveShape('SAW').value;
hypParameters.scaleIndex=255;
const hypCopy: HypersynthParameters = hypParameters.clone();
// @ts-expect-error Numeric authoring requires explicit schema context.
new HypersynthParameters(hypInput);
// Unsupported schema versions are checked at runtime.
new HypersynthParameters(hypInput, {schemaVersion: '6.6.x'});
// @ts-expect-error Shape assignments take numeric codes, not named values.
hypParameters.shape=hypParameters.shape;
// @ts-expect-error Current chord reference cannot be replaced.
hypParameters.currentChord=hypParameters.chords[0];
// @ts-expect-error Owned notes cannot be replaced.
hypParameters.chords[0][0]=new ChordInterval({value:1,enabled:true});
// @ts-expect-error Chord bank size is fixed.
hypParameters.chords.push(hypParameters.chords[0]);


import {Chord,ChordInterval,ChordOptions} from '../src';

declare const chordValues: ChordOptions;
const chord = new Chord(chordValues);
chord[0].enable();
chord[1].value = 253;
const noteCopy: ChordInterval = chord[0].clone();
const chordCopy: Chord = chord.clone();
const chordLength: 6 = chord.length;
for (const note of chord) { const enabled: boolean = note.enabled; }
hypParameters.currentChordIndex = 15;
const selectedChord: Chord | undefined = hypParameters.currentChord;
// @ts-expect-error Six fixed slots only.
chord[6].value = 1;
// @ts-expect-error Cannot resize a Chord.
chord.length = 7;
// @ts-expect-error Enabled state is read-only.
chord[0].enabled = 1;
// @ts-expect-error ScaleInterval values require numbers.
chord[0].value = 'FD';
// @ts-expect-error Six notes required in construction.
new Chord({intervals:[{value:0,enabled:true}]});


import {ExternalParameters,ExternalParametersOptions,CustomCC,CustomCCOptions} from '../src';

declare const externalInput: ExternalParametersOptions;
const externalParams = new ExternalParameters(externalInput);
externalParams.input = ExternalParameters.resolveInput('ALL RIGHT').value;
externalParams.port = ExternalParameters.resolvePort('USB').value;
externalParams.channel = 16;
externalParams.bank = null;
externalParams.programChange = 0;
externalParams.cca.cc = 74;
externalParams.cca.value = null;
const externalCopy: ExternalParameters = externalParams.clone();
const customCC: CustomCC = new CustomCC({cc:74,value:64});
const ccCopy: CustomCC = customCC.clone();
externalParams.cca = customCC;
// @ts-expect-error No fifth CC entry exists.
externalParams.cce = customCC;
// @ts-expect-error Channel is a number, not an optional value.
externalParams.channel = null;
// Standalone CustomCC is nullable.
customCC.cc = null;
// @ts-expect-error Enum assignments use numeric codes.
externalParams.input = 'USB STEREO';
// @ts-expect-error Named constructor inputs replace the CC array.
new ExternalParameters({...externalInput,customCcs:[{cc:1,value:null}]});
// @ts-expect-error Numeric constructor inputs do not accept enum objects.
new ExternalParameters({...externalInput,input:externalParams.input});

import {MIDIOutParameters} from '../src';

declare const midiParams: MIDIOutParameters;
midiParams.port=MIDIOutParameters.resolvePort('INTERNAL').value;
midiParams.ccj.cc=null;
midiParams.cca.value=127;
const midiCopy: CustomCC<'midi_out'>=midiParams.ccj.clone();
midiParams.cca=midiCopy;
// @ts-expect-error Only CCA through CCJ exist.
midiParams.cck;
// @ts-expect-error No CC collection wrapper.
midiParams.customCcs;
// @ts-expect-error CC numbers are numeric or null.
midiParams.cca.cc='74';

const nullableCC = new CustomCC({cc:null,value:64}, 'midi_out');
nullableCC.cc = null;
// @ts-expect-error External controller number cannot be unset.
externalParams.cca.cc = null;

// Partial construction uses canonical defaults.
new CustomCC<'midi_out'>({cc:null,value:null});

import type {SongOptions,LiveQuantize} from '../src';

song.name='EDIT';song.tempo=121.99;song.transpose=255;song.groove=31;
song.scaleIndex=15;song.key=Song.resolveKey('E').value;
song.liveQuantize={mode:'steps',steps:16};
const selectedScale: Scale=song.scale;
const songCopy: Song=song.clone();
const quantize: LiveQuantize=song.liveQuantize;
// @ts-expect-error The selected Scale reference is derived.
song.scale=new Scale();
// @ts-expect-error Named key values must be resolved to their numeric code before assignment.
song.key='E';
// @ts-expect-error Quantization variants cannot carry contradictory fields.
song.liveQuantize={mode:'chain_length',steps:16};
// @ts-expect-error Bank references remain fixed.
song.scales=[];

const songTableCount: 256 = song.tables.length;
const songTableRowCount: 16 = song.tables[0].rows.length;
const songTableThirdFX: FX = song.tables[0].rows[0].fx3;
const songFXCommandByte: number | null = song.tables[0].rows[0].fx1.command;

// Hypersynth authoring provides one chord bank and a selected index.
const selectedHypChordIndex: number | undefined = hypInput.currentChordIndex;
// @ts-expect-error Duplicate current-note records are not authoring inputs.
hypInput.currentChord;
import type {HypersynthOptions} from '../src';
declare const hypInstrumentValues: HypersynthOptions;
const hypParameterInput: HypersynthParameters | HypersynthParametersOptions | undefined = hypInstrumentValues.parameters;
// Plain parameter options inherit the owning instrument context.
const inheritedHypValues: HypersynthOptions = {...hypInstrumentValues, parameters: hypInput};

// @ts-expect-error Storage masks are not public chord authoring inputs.
new Chord({enabledIntervals:63,intervals:[0,0,0,0,0,0]});
// @ts-expect-error ChordInterval replaces the note terminology.
import {ChordNote} from '../src';

// Song scale authoring reuses the reviewed standalone contract.
const mixedSongScales: SongOptions['scales'] = [new Scale(), {}, {name:'CUSTOM',tune:442,intervals:Array.from({length:12},()=>({enabled:true,offset:0}))}];
// @ts-expect-error Stored Scale masks are not authoring options.
const rawSongScaleMask: SongOptions['scales'] = [{enabledNotes:4095}];
// @ts-expect-error Derived tuning offsets are not authoring options.
const rawSongScaleTuning: SongOptions['scales'] = [{tuningOffsetHz:0}];
// @ts-expect-error Formatted display text is derived.
const rawSongScaleDisplay: SongOptions['scales'] = [{display:{tuning:'440.00'}}];


// Options does not imply optional fields or interchangeable interval semantics.
import type {ChordIntervalOptions, ScaleIntervalOptions} from '../src';
const scaleIntervalDefaults: ScaleIntervalOptions = {};
const chordIntervalRequired: ChordIntervalOptions = {value:7,enabled:true};
// Partial construction uses canonical defaults.
const chordMissingEnablement: ChordIntervalOptions = {value:7};
// Partial construction uses canonical defaults.
new ChordInterval({});
// @ts-expect-error Scale intervals use offset, not chord byte values.
new ScaleInterval({value:7,enabled:true});
// @ts-expect-error Chord intervals use value, not tuning offsets.
new ChordInterval({offset:0.25,enabled:true});

import {SongRow} from '../src';
import type {SongRowOptions} from '../src';
const trackInput={chain:null,bookmarked:false};
const bookmarkRowOptions: SongRowOptions = {tracks:{1:trackInput,2:trackInput,3:trackInput,4:trackInput,5:trackInput,6:trackInput,7:trackInput,8:trackInput},bookmarkColor:0};
const bookmarkRow = new SongRow(bookmarkRowOptions, {schemaVersion: "6.6.2"});
bookmarkRow.tracks[1].enableBookmark(); bookmarkRow.tracks[8].disableBookmark();
bookmarkRow.tracks[1].chain=254;bookmarkRow.tracks[1].chain=null;
const bookmarkFlag:boolean = bookmarkRow.tracks[8].bookmarked;
const bookmarkClone:SongRow = bookmarkRow.clone();
bookmarkRow.bookmarkColor=SongRow.resolveBookmarkColor(5);bookmarkRow.bookmarkColor=0;
// @ts-expect-error Track numbers start at 1.
bookmarkRow.tracks[0];
// @ts-expect-error Track numbers end at 8.
bookmarkRow.tracks[9];
// @ts-expect-error Fixed track properties cannot be replaced.
bookmarkRow.tracks[1]=bookmarkRow.tracks[2];
// @ts-expect-error Bookmark state is edited by explicit methods.
bookmarkRow.tracks[1].bookmarked=true;
// @ts-expect-error Null is an unsupported layout, not an editable color.
bookmarkRow.bookmarkColor=null;
// @ts-expect-error No row-level enable method.
bookmarkRow.enableRowBookmark();
// @ts-expect-error Parallel bookmark arrays are retired.
bookmarkRow.bookmarks;

function explicitEnablementActions(interval: import('../src').ScaleInterval, chordInterval: import('../src').ChordInterval, sampler: import('../src').Sampler, none: import('../src').None) {
 interval.enable(); interval.disable(); chordInterval.enable(); chordInterval.disable();
 sampler.enableTranspose(); sampler.disableTranspose();
 // @ts-expect-error NONE does not support follow transpose.
 none.enableTranspose();
 // @ts-expect-error NONE does not support follow transpose.
 none.disableTranspose();
 // @ts-expect-error The track index must be numeric.
 bookmarkRow.enableBookmark('0');
}

import {EQ, EQBand} from '../src';
import type {EQOptions, EQBandOptions} from '../src';
const eqBandOptions:EQBandOptions={type:EQBand.resolveType('BELL').value,mode:0,frequency:1000,gain:1.25,q:50};
const authoredBand=new EQBand(eqBandOptions);
const eqOptions:EQOptions={lowBand:authoredBand,midBand:eqBandOptions,highBand:eqBandOptions};
const authoredEQ=new EQ(eqOptions);const copiedEQ:EQ=authoredEQ.clone();
// @ts-expect-error Derived gain storage is not an authoring input.
new EQBand({...eqBandOptions,gainHundredths:125});
// @ts-expect-error Display text is not an authoring input.
new EQBand({...eqBandOptions,display:{}});
authoredBand.gain=2;
// @ts-expect-error Storage units are not public.
authoredBand.gainHundredths;
// @ts-expect-error Formatting containers are not public.
authoredBand.display;
authoredEQ.lowBand=authoredBand;
authoredEQ.midBand=authoredBand;
authoredEQ.highBand=authoredBand;
// @ts-expect-error Band assignment requires an instance, not plain options.
authoredEQ.lowBand=eqBandOptions;
// @ts-expect-error Bands cannot be cleared.
authoredEQ.highBand=null;

const authoredGroove = new Groove({ppq: Ppq.PPQ96, steps: Array(16).fill(null)});
const fixedGrooveSteps: 16 = authoredGroove.steps.length;
const fixedGrooveSwing: 8 = authoredGroove.swing.length;
// @ts-expect-error Swing is computed, not an authoring option.
new Groove({ppq: Ppq.PPQ24, steps: Array(16).fill(null), swing: []});


import {Mixer} from '../src';
import type {MixerOptions} from '../src';
declare const mixerOptions: MixerOptions;
const authoredMixer: Mixer = new Mixer(mixerOptions);
const copiedMixer: Mixer = new Mixer(song.mixer);
const eighthMixerTrack: import('../src').MixerTrack = authoredMixer.tracks[8];
// @ts-expect-error Mixer constructor options do not include derived display.
new Mixer({...mixerOptions, display: {}});
// @ts-expect-error Author softClip as a boolean, not a preserved unknown byte.
new Mixer({...mixerOptions, softClip: {kind:'unknown',value:255}});
// Existing parameter instances are copied independently.
new Mixer({...mixerOptions, djFilter: song.mixer.djFilter});
// @ts-expect-error Plain DJ filter options require a numeric type.
new Mixer({...mixerOptions, djFilter: {type:song.mixer.djFilter.type}});
// @ts-expect-error Mixer collections remain fixed/read-only.
authoredMixer.tracks[1] = authoredMixer.tracks[2];

import {AnalogInputParameters, MixerSendsParameters, MixerLimiterParameters, MixerDJFilterParameters, MixerOTTParameters} from '../src';
const namedSends: MixerSendsParameters = authoredMixer.sends;
const namedInput: AnalogInputParameters = authoredMixer.inputs.analog;
const namedLimiter: MixerLimiterParameters = authoredMixer.limiter;
const namedFilter: MixerDJFilterParameters = authoredMixer.djFilter;
const namedOTT: MixerOTTParameters = authoredMixer.ott;
new MixerDJFilterParameters({type: MixerDJFilterParameters.resolveType('LOWPASS:HIGHPASS').value,cutoff:128,resonance:0});
authoredMixer.limiter = namedLimiter;
// Reviewed Limiter controls are editable.
namedLimiter.attack = 1;


import {Effects, ModFX, Delay, Reverb} from '../src';
const explicitModFX = new ModFX({type:0,depth:64,frequency:128,width:255,reverbSend:0,eq:song.effects.modFx.eq},{schemaVersion: '6.6.2'});
const namedDelay: Delay = song.effects.delay;
const namedReverb: Reverb = song.effects.reverb;
const effectsCopy: Effects = new Effects(song.effects);
const authoredDelay: Delay = new Delay({timeLeft:48,timeRight:48,feedback:128,width:255,reverbSend:0,eq:song.effects.delay.eq});
// @ts-expect-error New ModFX numeric controls require explicit schema context.
new ModFX({type:0,depth:0,frequency:0,width:0,reverbSend:0,eq:song.effects.modFx.eq});
// Unsupported schema versions are checked at runtime.
new ModFX({type:0,depth:0,frequency:0,width:0,reverbSend:0,eq:song.effects.modFx.eq},{schemaVersion: '6.6.x'});
// @ts-expect-error Display records are derived, not constructor inputs.
new Delay({timeLeft:0,timeRight:0,feedback:0,width:0,reverbSend:0,eq:song.effects.delay.eq,display:{}});
const delayFeedback: number = song.effects.delay.feedback;
// @ts-expect-error The redundant parameters wrapper is removed.
song.effects.delay.parameters;
// Reviewed Delay controls support numeric edits.
namedDelay.feedback = 0;


import {MIDISettings, MIDISyncParameters, MIDIRecordingParameters, MIDITrackInputParameters} from '../src';
import type {MIDISettingsOptions, MIDITrackInputs} from '../src';
declare const midiOptions: MIDISettingsOptions;
const ownedMIDI: MIDISettings = new MIDISettings(midiOptions);
const inputOne: MIDITrackInputParameters = ownedMIDI.input.tracks[1];
const fixedMIDITracks: MIDITrackInputs = ownedMIDI.input.tracks;
const syncParameters: MIDISyncParameters = ownedMIDI.syncIn;
const recordingParameters: MIDIRecordingParameters = ownedMIDI.recording;
// @ts-expect-error Tracks are addressed 1–8, not zero-based.
ownedMIDI.input.tracks[0];
// @ts-expect-error There is no ninth track.
ownedMIDI.input.tracks[9];
// @ts-expect-error Track routing collection is not an array.
ownedMIDI.input.tracks.push(inputOne);
// @ts-expect-error Track slots cannot be replaced.
ownedMIDI.input.tracks[1] = inputOne;
// @ts-expect-error No unverified combined sync display is exposed.
syncParameters.display;
// @ts-expect-error New options take numeric choices, not EnumValue records.
new MIDISyncParameters({clock:true,transport:MIDISyncParameters.resolveTransport('TRANSPORT')});
// @ts-expect-error Fresh recording options require boolean velocity.
new MIDIRecordingParameters({noteChannel:1,velocity:1,delayKill:0});

// MIDI mappings have named numeric inputs and a real Song owner.
import {MIDIMapping} from '../src';
import type {MIDIMappingOptions, MIDIMappingDestination, EnumValue} from '../src';
const mappingOptions: MIDIMappingOptions={channel:17,control:4,range:{minimum:255,maximum:0},destination:{group:5,index:0,parameter:9}};
const mapping: MIDIMapping=song.setMIDIMapping(0,mappingOptions);
const mappingChannel: EnumValue=mapping.channel;
const mappingDestination: MIDIMappingDestination=mapping.destination;
const parameterChoice: EnumValue=song.resolveMIDIMappingParameter(5,0,'CUTOFF');
new MIDIMapping(mappingOptions,song);
// @ts-expect-error An instrument type is not an owning Song.
new MIDIMapping(mappingOptions,'wavsynth');
// @ts-expect-error Named constructor options require numeric channel codes.
new MIDIMapping({...mappingOptions,channel:MIDIMapping.resolveChannel('AL')},song);
// Mapping control accepts validated numeric assignments.
mapping.control=4;
// @ts-expect-error Slots cannot be assigned directly.
song.midiMappings[0]=null;
// @ts-expect-error Generic display snapshots are no longer public inputs or properties.
mapping.display;
// @ts-expect-error Live V is not persisted.
mapping.V;
song.clearMIDIMapping(0);

import type {SamplerOptions, InstrumentModulatorOptions, AudioInstrumentOptions} from '../src';
import {AHDEnvelopeParameters} from '../src';
const samplerSlot: InstrumentModulatorOptions={destination:0,amount:255,parameters:new AHDEnvelopeParameters({attack:0,hold:0,decay:0})};
const samplerInput: SamplerOptions={name:'SAMPLE',transpose:true,tableTick:1,eqIndex:null,
 parameters:{playMode:0,modeAmount:0,slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{limit:0,amount:0,pan:128},mixer:{dry:255,modFx:0,delay:0,reverb:0},
 modulators:[samplerSlot,samplerSlot,samplerSlot,samplerSlot],table:song.tables[0]};
const authoredSampler=new Sampler(samplerInput, {schemaVersion: "6.0.1"});
const numericSampler=new Sampler({...samplerInput,parameters:new SamplerParameters(samplerInput.parameters as import('../src').SamplerParametersOptions)}, {schemaVersion: "6.0.1"});
const audioInput: AudioInstrumentOptions=samplerInput;
// @ts-expect-error Stored-code wrappers are not fresh scalar authoring inputs.
new Sampler({...samplerInput,transpose:{kind:'unknown',value:2}}, {schemaVersion: "6.0.1"});
// @ts-expect-error No forged instrument type in concrete constructor options.
new Sampler({...samplerInput,type:'wavsynth'}, {schemaVersion: "6.0.1"});
// @ts-expect-error Modulator parameter classes determine type; raw parameter objects do not.
const invalidSlot: InstrumentModulatorOptions={destination:0,amount:0,parameters:{attack:0,hold:0,decay:0}};
// @ts-expect-error Numeric options cannot use named-value wrappers.
new Sampler({...samplerInput,parameters:{...(samplerInput.parameters as import('../src').SamplerParametersOptions),playMode:SamplerParameters.resolvePlayMode(0)}}, {schemaVersion: "6.0.1"});

import {Wavsynth} from '../src';
import type {WavsynthOptions} from '../src';
const wavInput: WavsynthOptions={...samplerInput,parameters:{shape:9,size:0,mult:0,warp:0,scan:0}};
const authoredWav: Wavsynth=new Wavsynth(wavInput, {schemaVersion: "6.0.1"});
new Wavsynth({...wavInput,parameters:wavParameters,filter:authoredWav.filter}, {schemaVersion: "6.0.1"});
new Wavsynth(authoredWav, {schemaVersion: "6.0.1"});
// @ts-expect-error Wavsynth numeric construction rejects enum shape objects.
new Wavsynth({...wavInput,parameters:{shape:WavsynthParameters.resolveShape(0),size:0,mult:0,warp:0,scan:0}}, {schemaVersion: "6.0.1"});
// @ts-expect-error Concrete class determines instrument type.
new Wavsynth({...wavInput,type:'sampler'}, {schemaVersion: "6.0.1"});
// @ts-expect-error Sampler parameters are not Wavsynth parameters.
new Wavsynth({...wavInput,parameters:authoredSampler.parameters}, {schemaVersion: "6.0.1"});
// @ts-expect-error Shared authoring fields require a boolean, not stored unknown wrappers.
new Wavsynth({...wavInput,transpose:{kind:'unknown',value:2}}, {schemaVersion: "6.0.1"});

import type {MacrosynthOptions} from '../src';
const macroInput: MacrosynthOptions={...samplerInput,parameters:{shape:0,timbre:0,color:0,degrade:0,redux:0}};
const authoredMacro = new Macrosynth(macroInput, {schemaVersion: "6.0.1"});
new Macrosynth({...macroInput,parameters:authoredMacro.parameters,filter:authoredMacro.filter}, {schemaVersion: "6.0.1"});
new Macrosynth(authoredMacro, {schemaVersion: "6.0.1"});
// @ts-expect-error Numeric shape choices cannot be named-value objects.
new Macrosynth({...macroInput,parameters:{shape:MacrosynthParameters.resolveShape(0),timbre:0,color:0,degrade:0,redux:0}}, {schemaVersion: "6.0.1"});
// @ts-expect-error Class determines instrument type.
new Macrosynth({...macroInput,type:'sampler'}, {schemaVersion: "6.0.1"});
// @ts-expect-error Wavsynth parameters cannot be used for Macrosynth.
new Macrosynth({...macroInput,parameters:authoredWav.parameters}, {schemaVersion: "6.0.1"});

import {FMSynth} from '../src';
import type {FMSynthOptions} from '../src';
const fmInput: FMSynthOptions={...samplerInput,parameters:{algorithm:0,operators:[
 {shape:0,ratio:1,ratioFine:0,level:255,feedback:0,modA:0,modB:0},
 {shape:0,ratio:1,ratioFine:0,level:255,feedback:0,modA:0,modB:0},
 {shape:0,ratio:1,ratioFine:0,level:255,feedback:0,modA:0,modB:0},
 {shape:0,ratio:1,ratioFine:0,level:255,feedback:0,modA:0,modB:0},
],modValues:[0,0,0,0]}};
const authoredFM = new FMSynth(fmInput, {schemaVersion: "6.0.1"});
new FMSynth({...fmInput,parameters:authoredFM.parameters,filter:authoredFM.filter}, {schemaVersion: "6.0.1"});
new FMSynth(authoredFM);
// @ts-expect-error Concrete class determines instrument type.
new FMSynth({...fmInput,type:'fm_synth'}, {schemaVersion: "6.0.1"});
// @ts-expect-error Macrosynth parameters cannot be FM parameters.
new FMSynth({...fmInput,parameters:authoredMacro.parameters}, {schemaVersion: "6.0.1"});

import {External} from '../src';
import type {ExternalOptions} from '../src';
const externalInstrumentInput: ExternalOptions={...samplerInput,parameters:{input:0,port:0,channel:1,bank:null,programChange:null,
 cca:{cc:0,value:null},ccb:{cc:1,value:null},ccc:{cc:2,value:null},ccd:{cc:3,value:null}}};
const authoredExternal = new External(externalInstrumentInput, {schemaVersion:"6.0.1"});
new External({...externalInstrumentInput,parameters:authoredExternal.parameters,filter:authoredExternal.filter}, {schemaVersion: "6.0.1"});
new External(authoredExternal);
// @ts-expect-error Concrete class determines instrument type.
new External({...externalInstrumentInput,type:'external'}, {schemaVersion: "6.0.1"});
// @ts-expect-error FM parameters cannot be External parameters.
new External({...externalInstrumentInput,parameters:authoredFM.parameters}, {schemaVersion: "6.0.1"});

import type {MIDIOutOptions} from '../src';
const midiInstrumentInput: MIDIOutOptions={name:'MIDI',transpose:true,tableTick:1,eqIndex:null,
 modulators:samplerInput.modulators,table:samplerInput.table,parameters:{port:3,channel:1,bank:null,programChange:null,
 cca:{cc:null,value:null},ccb:{cc:1,value:null},ccc:{cc:2,value:null},ccd:{cc:3,value:null},
 cce:{cc:4,value:null},ccf:{cc:5,value:null},ccg:{cc:6,value:null},cch:{cc:7,value:null},cci:{cc:8,value:null},ccj:{cc:9,value:null}}};
const authoredMIDI = new MIDIOut(midiInstrumentInput, {schemaVersion:"6.0.1"});
new MIDIOut({...midiInstrumentInput,parameters:authoredMIDI.parameters}, {schemaVersion: "6.0.1"});
new MIDIOut(authoredMIDI, {schemaVersion: "6.0.1"});
// @ts-expect-error Unsupported audio components are not authoring inputs.
new MIDIOut({...midiInstrumentInput,filter:null}, {schemaVersion: "6.0.1"});
// @ts-expect-error Unsupported audio components cannot be assigned.
authoredMIDI.amplifier = null;
// @ts-expect-error External has only four custom CCs, not ten.
new MIDIOut({...midiInstrumentInput,parameters:authoredExternal.parameters}, {schemaVersion: "6.0.1"});

import type {NoneOptions} from '../src';
const noneInput: NoneOptions={name:'EMPTY'};
const authoredNone=new None(noneInput, {schemaVersion: "6.0.1"});
new None(authoredNone);
// @ts-expect-error None has no authorable transpose setting.
new None({...noneInput,transpose:false}, {schemaVersion: "6.0.1"});
// @ts-expect-error Uninterpreted null names are only preserved by reading/copying.
new None({name:null}, {schemaVersion: "6.0.1"});
// @ts-expect-error Required name has no inferred default.
new None();
// @ts-expect-error None remains read-only.
authoredNone.name='EDIT';

import {Hypersynth} from '../src';
const authoredHypInput: HypersynthOptions={...samplerInput,parameters:hypParameters};
const authoredHyp=new Hypersynth(authoredHypInput, {schemaVersion: "6.0.2"});
new Hypersynth({...authoredHypInput,filter:authoredHyp.filter,modulators:authoredHyp.modulators}, {schemaVersion: "6.0.2"});
new Hypersynth(authoredHyp, {schemaVersion: "6.0.2"});
// @ts-expect-error No independent version argument may contradict the parameter instance.
new Hypersynth({...authoredHypInput,schemaVersion:'6.0.1'}, {schemaVersion: "6.0.2"});
// @ts-expect-error Shared inputs use numeric filter choices.
new Hypersynth({...authoredHypInput,filter:{type:authoredHyp.filter.type,cutoff:0,resonance:0}}, {schemaVersion: "6.0.2"});

import {Phrase, PhraseRow} from '../src';
import type {PhraseRowOptions, PhraseOptions} from '../src';
const phraseRowInput: PhraseRowOptions={note:PhraseRow.resolveNote(0)?.value ?? null,instrument:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}};
const authoredPhraseRow=new PhraseRow(phraseRowInput);
const phraseInput: PhraseOptions={rows:Array(16).fill(authoredPhraseRow)};
new Phrase(phraseInput).clone();authoredPhraseRow.clone();
// @ts-expect-error Labels are derived; authoring takes a numeric code.
new PhraseRow({...phraseRowInput,note:PhraseRow.resolveNote(0)});
// Null explicitly clears the note.
new PhraseRow({...phraseRowInput,note:null});
// @ts-expect-error Note setters accept numeric codes, not EnumValue objects.
authoredPhraseRow.note=PhraseRow.resolveNote(0);

import {Chain,ChainRow} from '../src';
import type {ChainOptions,ChainRowOptions} from '../src';
const chainRowOptions: ChainRowOptions={phrase:null,transpose:255};
const chainOptions: ChainOptions={rows:Array.from({length:16},()=>chainRowOptions)};
const constructedChain: Chain=new Chain(chainOptions);
const copiedChainRow: ChainRow=constructedChain.rows[0].clone();
copiedChainRow.transpose=1;
copiedChainRow.phrase=254;
copiedChainRow.phrase=null;
// @ts-expect-error Transpose cannot be unset when editing.
copiedChainRow.transpose=null;
// @ts-expect-error Phrase references are numeric or null.
copiedChainRow.phrase='00';
// @ts-expect-error Editing fields does not allow replacing rows.
constructedChain.rows[0]=copiedChainRow;
// @ts-expect-error Transpose cannot be unset.
new ChainRow({phrase:null,transpose:null});
// @ts-expect-error Storage adapter metadata is not an authoring input.
new ChainRow({phrase:null,transpose:0,raw:{}});

authoredPhraseRow.note=PhraseRow.resolveNote('F-3')?.value ?? null;
authoredPhraseRow.instrument=127;authoredPhraseRow.instrument=null;
authoredPhraseRow.volume=127;authoredPhraseRow.volume=null;
// Null explicitly clears the note.
authoredPhraseRow.note=null;
// @ts-expect-error Named note snapshots remain immutable.
authoredPhraseRow.note.label='bad';
// FX replacement accepts an FX instance.
authoredPhraseRow.fx1=new FX({command:255,value:0});

authoredGroove.setStep(0, 254);
authoredGroove.setStep(15, null);
// @ts-expect-error Step values are numbers or null, not text.
authoredGroove.setStep(0, '06');
// @ts-expect-error PPQ stays read-only.
authoredGroove.ppq = Ppq.PPQ48;
// @ts-expect-error Steps cannot be edited directly.
authoredGroove.steps[0] = 6;
// @ts-expect-error Derived swing cannot be assigned.
authoredGroove.swing = [];

song.mixer.mix=255;
song.mixer.tracks[1].volume=0;
song.mixer.sends.modFx=128;
song.mixer.inputs.analog.dualMonoSends.delay=90;
// @ts-expect-error Levels are numeric, not formatted strings.
song.mixer.mix='FF';
// @ts-expect-error Track levels remain a read-only collection.
song.mixer.tracks[1]=song.mixer.tracks[2];
// @ts-expect-error Track zero does not exist.
song.mixer.tracks[0].volume=0;
// @ts-expect-error Sends are numeric.
song.mixer.sends.reverb=null;
song.mixer.inputs.analog.volume=0;
song.mixer.inputs.analog.dualMonoVolume=null;
song.mixer.inputs.usb.volume=255;

// @ts-expect-error Track nine does not exist.
song.mixer.tracks[9].volume=0;
// @ts-expect-error Track volumes require numbers.
song.mixer.tracks[3].volume='FF';
// @ts-expect-error Removed legacy method.
song.mixer.setTrackVolume(1,0);
// @ts-expect-error Removed legacy collection.
song.mixer.trackVolumes;

// @ts-expect-error Mixer.volume was renamed to mix.
song.mixer.volume=0;
// @ts-expect-error Constructor volume is not a supported alias for mix.
new Mixer({...mixerOptions,volume:0});

const ottAmount: number = song.mixer.ott.amount;
// Reviewed OTT controls support validated editing.
song.mixer.ott.amount=1;
// Reviewed OTT controls support validated editing.
song.mixer.ott.time=1;
// Reviewed OTT controls support validated editing.
song.mixer.ott.color=1;
song.mixer.ott=new MixerOTTParameters({amount:0,time:128,color:128});
// @ts-expect-error Removed split configuration.
song.mixer.ottDetails;
// @ts-expect-error Numeric OTT constructor input is no longer accepted.
new Mixer({...mixerOptions,ott:0});

// @ts-expect-error Only dual mono supports unset.
song.mixer.inputs.analog.volume=null;
// @ts-expect-error USB cannot be unset.
song.mixer.inputs.usb.volume=null;
// @ts-expect-error Removed sibling input.
song.mixer.inputs.analogDualMono;
song.mixer.inputs.analog=song.mixer.inputs.analog.clone();

song.mixer.limiter.amount=255;
song.mixer.limiter.attack=0;
song.mixer.limiter.release=128;
// @ts-expect-error Limiter controls are numeric, not formatted strings.
song.mixer.limiter.amount='FF';
// @ts-expect-error Limiter controls do not support unset.
song.mixer.limiter.attack=null;
song.mixer.limiter=song.mixer.limiter.clone();

// Reviewed DJ filter controls accept numeric edits; labels resolve separately.
namedFilter.type = MixerDJFilterParameters.resolveType('LOWPASS:HIGHPASS').value;
namedFilter.cutoff = 255;
namedFilter.resonance = 0;
// @ts-expect-error Setters require numeric codes, not labels.
namedFilter.type = 'LOWPASS:HIGHPASS';
// @ts-expect-error No unset cutoff.
namedFilter.cutoff = null;
authoredMixer.djFilter = namedFilter.clone();

// @ts-expect-error OTT values must be numeric.
song.mixer.ott.time='FF';
// @ts-expect-error OTT has no unset choice.
song.mixer.ott.color=null;

// @ts-expect-error OTT hex formatting uses shared display.hex, not a component display property.
song.mixer.ott.display;

// Soft clipping changes through explicit methods, not direct assignment.
song.mixer.enableSoftClip();
song.mixer.disableSoftClip();
// @ts-expect-error Read-only getter; use enableSoftClip/disableSoftClip.
song.mixer.softClip=true;
// @ts-expect-error Enable method takes no boolean argument.
song.mixer.enableSoftClip(false);

// ModFX edits retain schema-aware numeric type choices.
explicitModFX.type=explicitModFX.resolveType('COMB').value;
explicitModFX.depth=255;explicitModFX.frequency=0;
explicitModFX.width=128;explicitModFX.reverbSend=64;
// @ts-expect-error Assign numeric codes, resolving labels separately.
explicitModFX.type='COMB';
// @ts-expect-error No unset depth.
explicitModFX.depth=null;
explicitModFX.eq=song.mixer.eq;

namedDelay.timeLeft=0;namedDelay.timeRight=255;
namedDelay.width=128;namedDelay.reverbSend=64;
// @ts-expect-error Delay controls require numeric values.
namedDelay.timeLeft='FF';
// @ts-expect-error No unset feedback.
namedDelay.feedback=null;

namedReverb.roomSize=0;namedReverb.decay=255;namedReverb.shimmer=64;
namedReverb.depth=32;namedReverb.frequency=16;namedReverb.width=128;
// @ts-expect-error Reverb controls require numeric values.
namedReverb.decay='FF';
// @ts-expect-error No unset shimmer.
namedReverb.shimmer=null;

syncParameters.enableClock();syncParameters.disableClock();
syncParameters.transport=MIDISyncParameters.resolveTransport('TRANSPORT+SPP').value;
// @ts-expect-error Clock state is read-only; use the explicit methods.
syncParameters.clock=true;
// @ts-expect-error Assign numeric transport codes, not labels.
syncParameters.transport='OFF';
// @ts-expect-error Clock methods take no boolean argument.
syncParameters.enableClock(false);

recordingParameters.noteChannel=16;
recordingParameters.enableVelocity();recordingParameters.disableVelocity();
recordingParameters.delayKill=MIDIRecordingParameters.resolveDelayKill('BOTH').value;
// @ts-expect-error Velocity is read-only; use explicit methods.
recordingParameters.velocity=true;
// @ts-expect-error Channels must be numeric.
recordingParameters.noteChannel='OFF';
// @ts-expect-error Resolve labels before assigning numeric delay/kill codes.
recordingParameters.delayKill='BOTH';

import {MIDIInputParameters} from '../src';
ownedMIDI.input.mode=MIDIInputParameters.resolveMode('POLY').value;
ownedMIDI.input.enableProgramChange();ownedMIDI.input.disableProgramChange();
ownedMIDI.input.tracks[1].channel=16;ownedMIDI.input.tracks[8].instrument=127;
// @ts-expect-error Removed legacy trackInput path.
ownedMIDI.trackInput;
// @ts-expect-error Mode is now owned by input.
ownedMIDI.mode;
// @ts-expect-error Program-change is now owned by input.
ownedMIDI.programChange;
// @ts-expect-error Mode resolver moved with its catalog.
MIDISettings.resolveMode('POLY');
// @ts-expect-error Program-change uses explicit methods.
ownedMIDI.input.programChange=true;
ownedMIDI.input=ownedMIDI.input.clone();

ownedMIDI.controlMapChannel=MIDISettings.resolveControlMapChannel('ALL').value;
ownedMIDI.songRowCueChannel=16;
// @ts-expect-error Resolve labels before assigning numeric channel codes.
ownedMIDI.controlMapChannel='ALL';
// @ts-expect-error Cue channel is numeric, not nullable.
ownedMIDI.songRowCueChannel=null;

mapping.channel=MIDIMapping.resolveChannel('AL').value;
mapping.range={minimum:255,maximum:0};
// @ts-expect-error Range endpoints stay read-only; replace the pair.
mapping.range.minimum=1;
// @ts-expect-error Resolve labels before numeric assignment.
mapping.channel='AL';
// @ts-expect-error Resolved destination objects are not numeric authoring inputs.
mapping.destination=mappingDestination;

song.grooves[0].setPPQ(48);
// @ts-expect-error PPQ conversion requires a supported numeric resolution.
song.grooves[0].setPPQ(25);
// @ts-expect-error PPQ conversion does not accept a label.
song.grooves[0].setPPQ('48');

const installedSampler: Sampler = song.setInstrument(0,readSong(bytes).instruments[0] as Sampler);
song.setInstrument(127,specific);
// @ts-expect-error Replacement requires an Instrument instance, not options.
song.setInstrument(0,{type:'wavsynth'});
// @ts-expect-error Replacement index is numeric.
song.setInstrument('00',specific);

const installedScale: Scale = song.setScale(15,scale);
// @ts-expect-error Scale replacement accepts instances, not constructor options.
song.setScale(0,{name:'CUSTOM'});
// @ts-expect-error Slot index is numeric.
song.setScale('00',scale);

const installedGroove: Groove = song.setGroove(31, song.grooves[0]);
// @ts-expect-error Groove replacement requires an instance, not options.
song.setGroove(0, {steps: Array(16).fill(6), ppq: 24});
// @ts-expect-error Slot index is numeric.
song.setGroove('00', song.grooves[0]);
// @ts-expect-error The Groove bank remains read-only.
song.grooves[0] = installedGroove;

const installedEQ: EQ = song.setEQ(127, song.eqs[0]);
// @ts-expect-error Replacement accepts EQ instances, not constructor options.
song.setEQ(0, eqOptions);
// @ts-expect-error Slot index must be numeric.
song.setEQ('00', installedEQ);
// @ts-expect-error Bank slots cannot be assigned directly.
song.eqs[0] = installedEQ;

const installedChain: import('../src').Chain = song.setChain(254, song.chains[0]);
// @ts-expect-error Replacement requires a Chain instance, not options.
song.setChain(0, {rows: []});
// @ts-expect-error Slot index must be numeric.
song.setChain('00', installedChain);
// @ts-expect-error Chain bank slots cannot be assigned directly.
song.chains[0] = installedChain;

const installedPhrase: import('../src').Phrase = song.setPhrase(254, song.phrases[0]);
// @ts-expect-error Replacement requires a Phrase instance, not options.
song.setPhrase(0, {rows: []});
// @ts-expect-error Slot index must be numeric.
song.setPhrase('00', installedPhrase);
// @ts-expect-error Phrase bank slots cannot be assigned directly.
song.phrases[0] = installedPhrase;

const installedSongTable: import('../src').Table = song.setTable(255, song.tables[0]);
// @ts-expect-error Replacement requires a Table instance, not options.
song.setTable(0, {rows: []});
// @ts-expect-error Slot index must be numeric.
song.setTable('00', installedSongTable);
// @ts-expect-error Table bank slots cannot be assigned directly.
song.tables[0] = installedSongTable;

const installedSongRow: import('../src').SongRow = song.setRow(255, song.rows[0]);
// @ts-expect-error Replacement requires an instance, not options.
song.setRow(0, {tracks: {}, bookmarkColor: null});
// @ts-expect-error Index must be numeric.
song.setRow('00', installedSongRow);
// @ts-expect-error Bank slots cannot be assigned directly.
song.rows[0] = installedSongRow;

authoredBand.type = EQBand.resolveType('BELL').value;
authoredBand.mode = EQBand.resolveMode('STEREO').value;
authoredBand.frequency = 1000;
authoredBand.q = 50;
// @ts-expect-error Assign numeric codes, not labels.
authoredBand.type = 'BELL';
// @ts-expect-error Assign the resolved code, not the EnumValue object.
authoredBand.mode = EQBand.resolveMode('STEREO');
// @ts-expect-error Frequency must be numeric.
authoredBand.frequency = '1000';
// @ts-expect-error Q cannot be unset.
authoredBand.q = null;

const installedChainRow: import('../src').ChainRow = song.chains[0].setRow(15, song.chains[1].rows[0]);
// @ts-expect-error Replacement requires a ChainRow instance, not options.
song.chains[0].setRow(0, {phrase: null, transpose: 0});
// @ts-expect-error Row index must be numeric.
song.chains[0].setRow('00', installedChainRow);
// @ts-expect-error Fixed row slots cannot be assigned directly.
song.chains[0].rows[0] = installedChainRow;

const installedPhraseRow: import('../src').PhraseRow = song.phrases[0].setRow(15, song.phrases[1].rows[0]);
// @ts-expect-error Replacement requires a PhraseRow instance, not options.
song.phrases[0].setRow(0, {note: 0, instrument: null, volume: null, fx: []});
// @ts-expect-error Row index must be numeric.
song.phrases[0].setRow('00', installedPhraseRow);
// @ts-expect-error Fixed row slots cannot be assigned directly.
song.phrases[0].rows[0] = installedPhraseRow;

const installedTableRow: import('../src').TableRow = song.tables[0].setRow(15, song.tables[1].rows[0]);
// @ts-expect-error Replacement requires a TableRow instance, not options.
song.tables[0].setRow(0, {transpose: 0, volume: null, fx: []});
// @ts-expect-error Row index must be numeric.
song.tables[0].setRow('00', installedTableRow);
// @ts-expect-error Fixed row slots cannot be assigned directly.
song.tables[0].rows[0] = installedTableRow;

const namedFX: FX = song.phrases[0].rows[0].fx1;
song.phrases[0].rows[0].fx2 = namedFX;
song.tables[0].rows[0].fx3 = namedFX;
// @ts-expect-error Replacement requires an FX instance.
song.phrases[0].rows[0].fx1 = {command:0,value:0};
// @ts-expect-error Replacement requires an FX instance.
song.tables[0].rows[0].fx1 = {command:0,value:0};
// @ts-expect-error Indexed replacement is removed.
song.phrases[0].rows[0].setFX(0,namedFX);
// @ts-expect-error Indexed collection is removed.
song.tables[0].rows[0].fx;
// @ts-expect-error Container selectors must be named.
song.phrases[0].resolveFX(0,0);
const namedSlot: import('../src').FXSlot = 'fx3';
song.tables[0].resolveFX(0,namedSlot);

const songEQInputs: import('../src').SongOptions['eqs'] = [
  new EQ({lowBand: authoredBand, midBand: authoredBand, highBand: authoredBand}),
  {lowBand: {type:0, mode:0, frequency:1000, gain:0, q:50}, midBand: authoredBand, highBand: authoredBand},
];
// @ts-expect-error Plain EQ band type must be numeric, not a storage EnumValue.
const invalidSongEQInputs: import('../src').SongOptions['eqs'] = [{lowBand: {type: authoredBand.type, mode:0, frequency:1000, gain:0, q:50}, midBand: authoredBand, highBand: authoredBand}];

// @ts-expect-error Even boolean assignment is forbidden; use enable/disable.
scale.intervals[0]!.enabled = true;
// @ts-expect-error Even boolean assignment is forbidden; use enable/disable.
chord[0].enabled = false;

song.mixer.eq = globalEQ;
song.effects.reverb.eq = globalEQ;
// @ts-expect-error Assignment requires an EQ instance, not constructor options.
song.mixer.eq = {lowBand:globalEQ.lowBand,midBand:globalEQ.midBand,highBand:globalEQ.highBand};
// @ts-expect-error Global EQ cannot be cleared.
song.effects.delay.eq = null;

mapping.destination={group:5,index:0,parameter:9};

song.effects.modFx=explicitModFX;
song.effects.delay=authoredDelay;
song.effects.reverb=namedReverb;
// @ts-expect-error Replacement requires the correct effect class.
song.effects.delay=namedReverb;
// @ts-expect-error Effects cannot be cleared.
song.effects.modFx=null;
// @ts-expect-error Construct options before assignment.
song.effects.reverb={roomSize:0,decay:0,shimmer:0,depth:0,frequency:0,width:0,eq:globalEQ};

song.mixer=song.clone().mixer;
// @ts-expect-error Mixer replacement requires an instance, not options.
song.mixer={};
// @ts-expect-error Mixer cannot be cleared.
song.mixer=null;
// @ts-expect-error Effects are not Mixer instances.
song.mixer=song.effects;

song.effects=song.clone().effects;
// @ts-expect-error Effects replacement requires an instance, not options.
song.effects={modFx:song.effects.modFx,delay:song.effects.delay,reverb:song.effects.reverb};
// @ts-expect-error Effects cannot be cleared.
song.effects=null;
// @ts-expect-error A single effect is not an Effects container.
song.effects=song.effects.delay;

song.midiSettings=new MIDISettings(song.midiSettings);
// @ts-expect-error Settings replacement requires an instance.
song.midiSettings=midiOptions;
// @ts-expect-error Settings cannot be cleared.
song.midiSettings=null;

// @ts-expect-error FX authoring takes numeric bytes; resolve names before construction.
new FX({command:FX.resolveCommand(0),value:0});

song.midiSettings.syncIn = song.midiSettings.syncOut;
song.midiSettings.syncOut = song.midiSettings.syncIn.clone();
// @ts-expect-error Replacement requires a MIDISyncParameters instance.
song.midiSettings.syncIn = {clock: true, transport: 0};
// @ts-expect-error Replacement requires a MIDISyncParameters instance.
song.midiSettings.syncOut = song.midiSettings.recording;

song.midiSettings.recording = song.midiSettings.recording.clone();
// @ts-expect-error Replacement requires a MIDIRecordingParameters instance.
song.midiSettings.recording = {noteChannel: 1, velocity: true, delayKill: 0};
// @ts-expect-error Sync controls are not recording controls.
song.midiSettings.recording = song.midiSettings.syncIn;

song.midiSettings.input = song.midiSettings.input.clone();
// @ts-expect-error Replacement requires a MIDIInputParameters instance.
song.midiSettings.input = {tracks: song.midiSettings.input.tracks, mode: 0, programChange: false};
// @ts-expect-error Recording controls are not input controls.
song.midiSettings.input = song.midiSettings.recording;

song.mixer.sends = song.mixer.sends.clone();
// @ts-expect-error Replacement requires a MixerSendsParameters instance.
song.mixer.sends = {modFx: 0, delay: 0, reverb: 0};
// @ts-expect-error Limiter controls are not sends.
song.mixer.sends = song.mixer.limiter;

song.mixer.inputs.analog.sends = song.mixer.sends;
song.mixer.inputs.analog.dualMonoSends = song.mixer.sends;
song.mixer.inputs.usb.sends = song.mixer.sends;
// @ts-expect-error Replacement requires a MixerSendsParameters instance.
song.mixer.inputs.analog.sends = {modFx: 0, delay: 0, reverb: 0};
// @ts-expect-error Replacement requires a MixerSendsParameters instance.
song.mixer.inputs.analog.dualMonoSends = song.mixer.limiter;
// @ts-expect-error Replacement requires a MixerSendsParameters instance.
song.mixer.inputs.usb.sends = {modFx: 0, delay: 0, reverb: 0};

song.mixer.inputs.usb = song.mixer.inputs.usb.clone();
// @ts-expect-error Input container cannot be replaced.
song.mixer.inputs = song.mixer.inputs;
// @ts-expect-error Analog replacement requires its matching class.
song.mixer.inputs.analog = song.mixer.inputs.usb;
// @ts-expect-error USB replacement requires an instance, not plain options.
song.mixer.inputs.usb = {volume: 0, sends: song.mixer.sends};

// @ts-expect-error Replacement requires a MixerLimiterParameters instance.
song.mixer.limiter = {amount: 0, attack: 0, release: 0};
// @ts-expect-error Send controls are not Limiter controls.
song.mixer.limiter = song.mixer.sends;

// @ts-expect-error Replacement requires a MixerDJFilterParameters instance.
song.mixer.djFilter = {type: 0, cutoff: 128, resonance: 0};
// @ts-expect-error Limiter controls are not DJ filter controls.
song.mixer.djFilter = song.mixer.limiter;

// @ts-expect-error Replacement requires a MixerOTTParameters instance.
song.mixer.ott = {amount: 0, time: 128, color: 128};
// @ts-expect-error Limiter controls are not OTT controls.
song.mixer.ott = song.mixer.limiter;

editableSampler.table = editableSampler.table.clone();
// @ts-expect-error Table replacement requires an instance.
editableSampler.table = {rows: editableSampler.table.rows};
// @ts-expect-error Active instruments cannot clear their table.
editableSampler.table = null;
const tableless = new None({name: 'NONE'}, {schemaVersion: "6.0.1"});
// @ts-expect-error NONE has no editable table.
tableless.table = editableSampler.table;

editableSampler.amplifier = editableSampler.amplifier.clone();
// @ts-expect-error Amplifier replacement requires an instance.
editableSampler.amplifier = {amount: 0, limit: 0, pan: 128};
// @ts-expect-error Audio instruments cannot clear their amplifier.
editableSampler.amplifier = null;
// @ts-expect-error NONE amplifier is read-only.
tableless.amplifier = editableSampler.amplifier;
// @ts-expect-error MIDI Out amplifier is read-only.
authoredMIDI.amplifier = editableSampler.amplifier;

editableSampler.filter = editableSampler.filter.clone();
// @ts-expect-error instance required
editableSampler.filter = {type:0,cutoff:0,resonance:0};
// @ts-expect-error unsupported component
 tableless.filter = editableSampler.filter;
// @ts-expect-error unsupported component
 authoredMIDI.filter = editableSampler.filter;

editableSampler.mixer = editableSampler.mixer.clone();
// @ts-expect-error Mixer replacement requires an instance.
editableSampler.mixer = {dry:0,modFx:0,delay:0,reverb:0};
// @ts-expect-error Audio instruments cannot clear their mixer.
editableSampler.mixer = null;
// @ts-expect-error NONE mixer is read-only.
tableless.mixer = editableSampler.mixer;
// @ts-expect-error MIDI Out mixer is read-only.
authoredMIDI.mixer = editableSampler.mixer;

editableSampler.parameters = editableSampler.parameters.clone();
// @ts-expect-error Parameters replacement requires an instance, not numeric options.
editableSampler.parameters = {modeAmount:0,playMode:0,slice:0,start:0,loopStart:0,length:0,degrade:0,samplePath:''};
// @ts-expect-error Cannot remove Sampler parameters.
editableSampler.parameters = null;
// @ts-expect-error Other instrument parameter types are invalid.
editableSampler.parameters = editableSampler.mixer;

authoredWav.parameters = wavParameters.clone();
// @ts-expect-error Replacement requires a parameter instance, not options.
authoredWav.parameters = {shape:0,size:0,mult:0,warp:0,scan:0};
// @ts-expect-error Cannot clear Wavsynth parameters.
authoredWav.parameters = null;
// @ts-expect-error Sampler parameters cannot replace Wavsynth parameters.
authoredWav.parameters = editableSampler.parameters;

macrosynth.parameters = macParameters.clone();
// @ts-expect-error Replacement requires a parameter instance, not options.
macrosynth.parameters = {shape:0,timbre:0,color:0,degrade:0,redux:0};
// @ts-expect-error Cannot clear Macrosynth parameters.
macrosynth.parameters = null;
// @ts-expect-error Wavsynth parameters cannot replace Macrosynth parameters.
macrosynth.parameters = wavParameters;

authoredFM.parameters = fmParameters.clone();
// @ts-expect-error Replacement requires an instance, not options.
authoredFM.parameters = {algorithm:0,operators:[fmOperatorInput,fmOperatorInput,fmOperatorInput,fmOperatorInput],modValues:[0,0,0,0]};
// @ts-expect-error Cannot clear FM parameters.
authoredFM.parameters = null;
// @ts-expect-error Other parameter types cannot replace FM parameters.
authoredFM.parameters = macParameters;

authoredHyp.parameters = hypParameters.clone();
// @ts-expect-error Replacement requires an instance, not authoring options.
authoredHyp.parameters = hypInput;
// @ts-expect-error Cannot clear Hypersynth parameters.
authoredHyp.parameters = null;
// @ts-expect-error Other parameter types cannot replace Hypersynth parameters.
authoredHyp.parameters = fmParameters;

// Owned-component replacement requires actual typed instances.
// @ts-expect-error Parameter replacement cannot use plain options.
editableModulator.parameters = {oscillator:0,trigger:0,frequency:16};
// @ts-expect-error Named CC replacement cannot use plain options.
externalParams.cca = {cc:74,value:0};
// @ts-expect-error Named CC replacement cannot be cleared.
midiParams.ccj = null;

const dualMonoVisible: boolean = song.mixer.inputs.analog.dualMonoSendsVisible;
// @ts-expect-error Visibility is derived, not assignable.
song.mixer.inputs.analog.dualMonoSendsVisible = false;
// @ts-expect-error Use shared display helpers.
song.mixer.display;
// @ts-expect-error Use numeric properties and explicit visibility.
song.mixer.inputs.analog.display;
// @ts-expect-error Use shared display helpers.
song.mixer.inputs.usb.display;

// @ts-expect-error Removed presentation-only result type.
import type {MixerDisplay} from '../src';
// @ts-expect-error Removed presentation-only result type.
import type {AnalogInputDisplay} from '../src';

// @ts-expect-error Effects formatting uses numeric values and shared helpers.
song.effects.modFx.display;
// @ts-expect-error Pair composition belongs to the renderer.
song.effects.delay.display;
// @ts-expect-error Effects formatting uses numeric values and shared helpers.
song.effects.reverb.display;

// @ts-expect-error No public storage-unit getter.
scale.intervals[0]!.offsetHundredths;

// @ts-expect-error Stored offset is internal.
scale.tuningOffsetHz;
// @ts-expect-error No legacy tuning aliases.
scale.tuningHz;
// @ts-expect-error No legacy display alias.
scale.tuningHzDisplay;
// @ts-expect-error Constructor uses the M8 TUNE name.
new Scale({tuningHz:442});

// @ts-expect-error Table authoring options are explicit, not an inferred generic extension.
new Table({rows:[],metadata:{}});
// @ts-expect-error TableRow authoring options reject undeclared controls.
new TableRow({transpose:0,volume:null,fx1:new FX({command:255,value:0}),fx2:new FX({command:255,value:0}),fx3:new FX({command:255,value:0}),raw:{}});

// Readers accept byte views, never coercible arrays or raw buffers.
// @ts-expect-error Plain arrays are not byte views.
parseM8([0,1]);
// @ts-expect-error ArrayBuffer must first be wrapped in Uint8Array.
readM8(new ArrayBuffer(16));
// @ts-expect-error DataView is not Uint8Array.
readSong(new DataView(new ArrayBuffer(16)));
// @ts-expect-error Strings are not file bytes.
readInstrument('file.m8i');
// @ts-expect-error Different typed arrays are not byte inputs.
readScale(new Uint16Array(16));
// @ts-expect-error Numbers are not byte lengths to allocate implicitly.
readTheme(16);

// Shared schema selection is exclusive and context remains read-only.
import type {SchemaContext, SchemaOptions} from '../src';
const context: SchemaContext = song.schema;
const selection: SchemaOptions = {firmwareVersion:'6.6.x'};
// @ts-expect-error Context is not mutable authoring state.
context.version='6.5.0';
// @ts-expect-error Schema selection cannot provide two competing selectors.
const competingSchema: SchemaOptions = {schemaVersion:'6.0.2',firmwareVersion:'6.6.x'};
// @ts-expect-error Fresh ambiguous instruments require explicit context.
new None({name:'EMPTY'});
// @ts-expect-error Context cannot be replaced on an existing object.
song.schema=context;

// Canonical defaults complete Theme roles/channels; standalone Color remains explicit.
new Theme();
new Theme({textTitles:{r:0},background:undefined});
// @ts-expect-error An unset RGB channel is not a valid color.
new Theme({background:{r:null}});

import {TriggerEnvelopeParameters} from '../src';
// Nullable choices require explicit narrowing before enum access.
const absentNote = PhraseRow.resolveNote(null);
const absentSource = TriggerEnvelopeParameters.resolveSource(null);
const absentMod = FMSynthOperatorParameters.resolveModA(null);
const absentFX = FX.resolveCommand(null);
// @ts-expect-error A resolver may return null.
absentNote.value;
// @ts-expect-error A resolver may return null.
absentSource.label;
// @ts-expect-error A resolver may return null.
absentMod.value;
// @ts-expect-error A resolver may return null.
absentFX.value;
fmParameters.operators[0].modA=null;
fmParameters.operators[0].modB=null;
editableFX.setCommand(null);
editableFX.command=null;
// @ts-expect-error Undefined does not explicitly clear a command.
editableFX.command=undefined;

// Contextual EQ defaults permit partial bands only with an explicit role.
new EQ({profile:'delay',lowBand:{frequency:600}});
// @ts-expect-error A standalone EQ cannot infer a role.
new EQ({lowBand:{frequency:600}});

new FX(); new FX({value:10});
new TableRow(); new TableRow({fx1:{command:null}});
new Table(); new Table({rows:Array.from({length:16},()=>({volume:0}))});
// @ts-expect-error Supplied rows must be present options or instances.
new Table({rows:[undefined]});

new Phrase(); new PhraseRow();
new PhraseRow({note:0,fx1:{value:32}});
new Phrase({rows:Array.from({length:16},()=>({}))});
// @ts-expect-error Rows cannot be undefined entries in a supplied collection.
new Phrase({rows:[undefined]});

new Chain(); new ChainRow(); new ChainRow({phrase:0});
new Chain({rows:Array.from({length:16},()=>({}))});
// @ts-expect-error Supplied collections require present rows.
new Chain({rows:[undefined]});

// An explicit non-default CC policy also requires its runtime context.
// @ts-expect-error External policy cannot be selected by an erased type argument alone.
new CustomCC<'external'>({cc:1});
new CustomCC<'external'>({cc:1}, 'external');
new CustomCC();
