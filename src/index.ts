export {writeScale, writeTheme, writeInstrument, writeSong} from './writers';
export type {SchemaContext, SchemaOptions} from './schema-context';
export {M8ValidationError, type ValidationPath} from './validation';
export {parseM8, M8ReadError, findSchemaVersion} from './parser';
export type {ParsedM8File, Firmware, ReadErrorCode} from './parser';
export {readM8, readSong, readInstrument, readScale, readTheme} from './readers';

export {
  Song, Instrument, None, Sampler,
  Wavsynth, Macrosynth, FMSynth, Hypersynth,
  External, MIDIOut, Scale, Theme,
  Modulator, AHDEnvelope, ADSREnvelope, DrumEnvelope,
  LFO, TriggerEnvelope, Tracking, Table,
  TableRow, FX, Phrase, PhraseRow,
  Chain, ChainRow, Groove, SongRow, SongRowTrack,
  Mixer, Effects, ModFX, Delay,
  Reverb, EQ, EQBand, MIDISettings,
  MIDIMapping, ScaleInterval, Color
} from './models';
export type {
  FXCommand, FXCommandResolution, ScaleOptions, ScaleIntervalOptions,
  M8File, AnyInstrument, AnyModulator, FileMetadata,
  FileSource
} from './models';

export type {EnumValue, KnownEnumValue, UnknownEnumValue} from './values';

export {Ppq} from './ppq';

export type {FixedTuple} from './collections';

export type {ColorOptions, HSVValues, ThemeOptions} from './models';

export {display} from './display';

export {FilterParameters, AmplifierParameters, MixerParameters} from './models';
export type {
  FilterParametersOptions, AmplifierParametersOptions, MixerParametersOptions, AudioInstrumentType
} from './models';

export type {
  NoneOptions, SamplerOptions, SamplerParametersOptions, WavsynthOptions,
  WavsynthParametersOptions, MacrosynthOptions, MacrosynthParametersOptions, FMSynthOptions,
  FMSynthParametersOptions, FMSynthOperatorParametersOptions, HypersynthOptions, HypersynthParametersOptions,
  HypersynthSchemaVersion, ChordOptions, ChordIntervalOptions,
  ExternalOptions, ExternalParametersOptions, CustomCCOptions, MIDIOutOptions,
  MIDIOutParametersOptions
} from './models';

export type {InstrumentMetadata} from './models';

export {
  SamplerParameters, WavsynthParameters, MacrosynthParameters, FMSynthParameters,
  FMSynthOperatorParameters, HypersynthParameters, Chord, ChordInterval,
  ExternalParameters, CustomCC, MIDIOutParameters
} from './models';

export {
  AHDEnvelopeParameters, ADSREnvelopeParameters, DrumEnvelopeParameters, LFOParameters,
  TriggerEnvelopeParameters, TrackingParameters
} from './models';
export type {
  AHDEnvelopeOptions, AHDEnvelopeParametersOptions, ADSREnvelopeOptions, ADSREnvelopeParametersOptions,
  DrumEnvelopeOptions, DrumEnvelopeParametersOptions, LFOOptions, LFOParametersOptions,
  TriggerEnvelopeOptions, TriggerEnvelopeParametersOptions, TrackingOptions, TrackingParametersOptions
} from './models';

export type {InstrumentTypeWithModulators} from './modulation';

export type {SongOptions, LiveQuantize} from './models';

export type {ChainOptions, ChainRowOptions, TableOptions, TableRowOptions, PhraseOptions, PhraseRowOptions, EffectsOptions} from './models';

export type {FXOptions, PhraseNote} from './models';

export type {ModFXOptions, DelayOptions, ReverbOptions} from './models';

export type {ModulatorSlots} from './models';
export type {FXCommandValue} from './fx-command';

export type {SongRowOptions, SongRowTrackOptions, SongRowTracks, SongTrackNumber} from './models';

export type {EQBandOptions, EQOptions} from './models';

export type {GrooveOptions} from './models';

export type {MixerOptions, MixerSendsParametersOptions, AnalogInputParametersOptions, USBInputParametersOptions, MixerLimiterParametersOptions, MixerDJFilterParametersOptions, MixerOTTParametersOptions} from './models';

export {MixerSendsParameters, AnalogInputParameters, USBInputParameters, MixerLimiterParameters, MixerDJFilterParameters, MixerOTTParameters} from './models';

export type {ModFXSchemaVersion} from './models';

export {MIDIInputParameters, MIDISyncParameters, MIDIRecordingParameters, MIDITrackInputParameters} from './models';
export type {MIDIInputParametersOptions, MIDISettingsOptions, MIDISyncParametersOptions, MIDIRecordingParametersOptions, MIDITrackInputParametersOptions, MIDITrackInputs} from './models';

export type {MIDIMappingOptions, MIDIMappingDestinationOptions, MIDIMappingDestination, MIDIMappingRange} from './models';

export type {InstrumentOptions, AudioInstrumentOptions, InstrumentModulatorOptions} from './models';

export {MixerTrack} from './models';
export type {MixerTrackOptions, MixerTracks} from './models';

export type {FXSlot} from './models';

export type {BinaryFormatOptions, TextReadOptions, TextWriteOptions, FileReadOptions, FileWriteOptions} from './file-format';
