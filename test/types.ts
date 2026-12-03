import {parseM8} from '../src';

const file = parseM8(new Uint8Array());
if (file.kind === 'scale') {
  const tuning: number = file.data.tuningOffset;
  const name: Uint8Array = file.data.name;
  // @ts-expect-error Scale does not contain Song instruments.
  file.data.instruments;
}
if (file.kind === 'song') {
  const name: Uint8Array = file.data.projectSettings.name;
  const count: number = file.data.instruments.length;
}
if (file.kind === 'instrument' && file.schemaVersion === '6.0.2') {
  const body = file.data.instrument.body;
  if (body && 'shape' in body) { const shape: number = body.shape; }
}
// @ts-expect-error Unsupported firmware is not an accepted option.
parseM8(new Uint8Array(), { firmware: '1.0.x' });

import {hypersynthView} from '../src/hypersynth';
const instrument = hypersynthView(file);
const shift: number = instrument.parameters.shift;
// @ts-expect-error Instrument-specific controls are grouped under settings.
instrument.shift;
// @ts-expect-error Hypersynth does not have Sampler settings.
instrument.parameters.samplePath;
for (const mod of instrument.modulators) {
  if (mod.type === 'ahd_env') {
    const attack: number = mod.parameters.attack;
    // @ts-expect-error AHD has no oscillator.
    mod.parameters.oscillator;
  }
  if (mod.type === 'lfo') {
    const frequency: number = mod.parameters.frequency;
    // @ts-expect-error LFO has no envelope attack.
    mod.parameters.attack;
  }
}
// @ts-expect-error Reading now accepts only bytes, even for a previously supported firmware selector.
parseM8(new Uint8Array(), { firmware: '6.6.x' });

const shape = instrument.parameters.shape;
if (shape?.known) {
  const id: string = shape.id;
  const label: string = shape.label;
  if (shape.id === 'sine_organ') {
    const value: 11 = shape.value;
    const label: 'SINE ORGAN' = shape.label;
  }
  // @ts-expect-error Enum labels are readonly.
  shape.label = 'WRONG';
  // @ts-expect-error Enum codes are readonly.
  shape.value = 0;
} else if (shape) {
  const value: number = shape.value;
  const label: undefined = shape.label;
  // @ts-expect-error Unknown enum values have no valid identifier.
  const id: string = shape.id;
}
if (instrument.filter.type.known) {
  // @ts-expect-error Hypersynth cannot expose a Wavsynth-only known filter.
  const wav: 'wav_lowpass' = instrument.filter.type.id;
}

// Consumers can handle any enum without importing a generated schema catalog.
import type {EnumValue,KnownEnumValue} from '../src';

function displayEnum(value: EnumValue): string {
  if (value.known) {
    const known: KnownEnumValue = value;
    return known.label;
  }
  return `Unknown (${value.value})`;
}
if (instrument.parameters.shape) displayEnum(instrument.parameters.shape);
displayEnum(instrument.filter.type);
displayEnum(instrument.amplifier.limit);
for (const m of instrument.modulators) {
  displayEnum(m.destination);
  if (m.type === 'lfo') {
    displayEnum(m.parameters.oscillator);
    displayEnum(m.parameters.trigger);
  }
  if (m.type === 'tracking') displayEnum(m.parameters.source);
}
// @ts-expect-error Raw numeric controls are not enum objects.
displayEnum(instrument.parameters.shift);
// @ts-expect-error Structural discriminators remain strings, not enum objects.
displayEnum(instrument.type);

// Internal constructor accepts parsed objects and their owner context.
import { createModulator } from '../src/modulation';
import type { Modulation601_Slot } from '../generated/model';
declare const parsedSlot: Modulation601_Slot;
const samplerMod = createModulator(parsedSlot, {type:'sampler',schemaVersion:'6.0.2'});
if (samplerMod.destination.known && samplerMod.destination.id === 'loop_start') {
  const value: 3 = samplerMod.destination.value;
  const label: 'LOOP ST' = samplerMod.destination.label;
}
const hyperMod = createModulator(parsedSlot, {type:'hypersynth',schemaVersion:'6.0.2'});
if (hyperMod.destination.known) {
  // @ts-expect-error Sampler-only destination cannot be Hypersynth's destination.
  const wrong: 'loop_start' = hyperMod.destination.id;
}
// @ts-expect-error Owner context is required.
createModulator(parsedSlot);
// @ts-expect-error Parsed file containers are not modulation records.
createModulator(file, {type:'hypersynth',schemaVersion:'6.0.2'});
// @ts-expect-error NONE has no modulators.
createModulator(parsedSlot, {type:'none',schemaVersion:'6.0.2'});
// @ts-expect-error Whole-file modulation helper is no longer public.
import {modulationView} from '../src';


import {samplerView} from '../src/sampler';
const sampler = samplerView(file);
const samplePath: string = sampler.parameters.samplePath;
// @ts-expect-error Hypersynth parameters are not Sampler settings.
sampler.parameters.shape;
if (sampler.parameters.playMode.known && sampler.parameters.playMode.id === 'osc_ping_pong') {
  const code: 8 = sampler.parameters.playMode.value;
  const label: 'OSC PP' = sampler.parameters.playMode.label;
}
// @ts-expect-error Enum properties are readonly.
sampler.parameters.playMode.value = 1;
for (const mod of sampler.modulators) {
  if (mod.destination.known && mod.destination.id === 'loop_start') {
    const code: 3 = mod.destination.value;
  }
  if (mod.destination.known) {
    // @ts-expect-error Hypersynth-only destination is excluded.
    const wrong: 'shift' = mod.destination.id;
  }
}

for (const mod of sampler.modulators) {
  if (mod.type === 'trig_env' && mod.parameters.source !== null) {
    displayEnum(mod.parameters.source);
    if (mod.parameters.source.known && mod.parameters.source.id === 'track_8') {
      const code: 135 = mod.parameters.source.value;
      const label: 'TRACK 8' = mod.parameters.source.label;
    }
    if (!mod.parameters.source.known) {
      const absent: undefined = mod.parameters.source.label;
    }
    // @ts-expect-error Source enum fields are readonly.
    mod.parameters.source.value = 0;
    // @ts-expect-error Source has the common enum shape, not extra reference fields.
    mod.parameters.source.trackIndex;
  }
}

const tableRow = sampler.table.rows[0]!;
const rowVolume: number | null = tableRow.volume;
const fx = tableRow.fx[0]!;
displayEnum(fx.command);
const argument: number = fx.value;
// @ts-expect-error FX arguments have no parameter label.
argument.label;
if (fx.command.known && fx.command.id === 'play') {
  const code: 131 = fx.command.value;
  const label: 'PLY' = fx.command.label;
}
// @ts-expect-error Table commands are read-only enum values.
fx.command.value = 0;
// @ts-expect-error Readable table rows are readonly.
tableRow.volume = 2;
// @ts-expect-error Internal table constructor is not a public package export.
import {createInstrumentTable} from '../src';


import {wavsynthView} from '../src/wavsynth';
const wav = wavsynthView(file);
displayEnum(wav.parameters.shape);
const wavArgument = wav.table.rows[0]!.fx[0]!.value;
const wavAmount: number = wavArgument;
if (wav.parameters.shape.known && wav.parameters.shape.id === 'vox_voxsynth') {
  const code: 69 = wav.parameters.shape.value;
  const label: 'WT-VOX:VOXSYNTH' = wav.parameters.shape.label;
}
for (const mod of wav.modulators) {
  if (mod.destination.known && mod.destination.id === 'size') {
    const code: 3 = mod.destination.value;
  }
}
// @ts-expect-error Shape enum snapshots are readonly.
wav.parameters.shape.value = 0;
// @ts-expect-error Wavsynth has no sample path.
wav.parameters.samplePath;

import {macrosynthView} from '../src/macrosynth';
const mac = macrosynthView(file);
displayEnum(mac.parameters.shape);
const timbre: number = mac.parameters.timbre;
const macArgument = mac.table.rows[0]!.fx[0]!.value;
const macFxValue: number = macArgument;
// @ts-expect-error Macrosynth has no Wavsynth size setting.
mac.parameters.size;
// @ts-expect-error Enum values are immutable.
mac.parameters.shape.label = 'other';

import {fmSynthView} from '../src/fm-synth';
const fm = fmSynthView(file);
displayEnum(fm.parameters.algorithm);
if(fm.parameters.operators[0]!.modA) displayEnum(fm.parameters.operators[0]!.modA);
const ratio: number = fm.parameters.operators[0]!.ratio;
// @ts-expect-error Operator snapshots are readonly.
fm.parameters.operators[0]!.ratio = 2;
// @ts-expect-error FM has no Macrosynth timbre.
fm.parameters.timbre;

import {externalView} from '../src/external';
const ext = externalView(file);
displayEnum(ext.parameters.input);
displayEnum(ext.parameters.port);
const bank: number | null = ext.parameters.bank;
const ccValue: number | null = ext.parameters.customCcs[0]!.value;
// @ts-expect-error CC snapshot properties are readonly.
ext.parameters.customCcs[0]!.value = 1;
// @ts-expect-error External has no oscillator shape.
ext.parameters.shape;

import {midiOutView} from '../src/midi-out';
const midi = midiOutView(file);
displayEnum(midi.parameters.port);
const midiCc: number | null = midi.parameters.customCcs[0]!.cc;
// @ts-expect-error MIDI Out has no audio filter group.
midi.filter;
// @ts-expect-error CC snapshots are readonly.
midi.parameters.customCcs[0]!.cc = 1;

import {noneView} from '../src/none';
const none = noneView(file);
// @ts-expect-error None has no interpreted instrument-specific settings.
none.parameters;
// @ts-expect-error None body does not expose modulators.
none.modulators;

// @ts-expect-error None has no editable table view.
none.table;
// @ts-expect-error Stored common fields are available through raw, not None controls.
none.transpose;

import {songView} from '../src/song';
const songInstrument = songView(file).instruments[0]!;
if (songInstrument.type === 'hypersynth') displayEnum(songInstrument.parameters.shape!);
if (songInstrument.type === 'none') {
 // @ts-expect-error None remains identity-only in Songs.
 songInstrument.table;
}

const phraseNote = songView(file).phrases[0]!.rows[0]!.note;
if(phraseNote) displayEnum(phraseNote);
if (phraseNote?.known && phraseNote.id === 'c_4') {
 const middleC: 36 = phraseNote.value;
 const label: 'C-4' = phraseNote.label;
}
// @ts-expect-error ScaleInterval enum values are readonly.
phraseNote.value = 0;

const arrangement = songView(file);
const chainReference: number | null = arrangement.rows[0]!.tracks[0]!;
const phraseReference: number | null = arrangement.chains[0]!.rows[0]!.phrase;
// @ts-expect-error Arrangement snapshots are readonly.
arrangement.rows[0]!.tracks[0] = 1;
// @ts-expect-error Chain row fields are readonly.
arrangement.chains[0]!.rows[0]!.transpose = 1;

const grooveStep: number | null = songView(file).grooves[0]!.steps[0]!;
// @ts-expect-error Readable groove steps are readonly.
songView(file).grooves[0]!.steps[0] = 1;

const phraseArgument: number = songView(file).phrases[0]!.rows[0]!.fx[0]!.value;
const bankArgument: number = songView(file).tables[0]!.rows[0]!.fx[0]!.value;

// HSV inputs are complete byte-shaped triples; validation of limits also runs in JS.
import type {HSVValues} from '../src';

import {Color as HSVTestColor} from '../src';

const hsvTestColor = new HSVTestColor({r: 0, g: 0, b: 0});
const hsvInput: HSVValues = {h: 128, s: 128, v: 192};
hsvTestColor.setHSV(hsvInput);
const hsvSnapshot: HSVValues = hsvTestColor.hsv;
// @ts-expect-error Derived snapshot is read-only.
hsvSnapshot.h = 0;
// @ts-expect-error Derived accessor cannot be assigned.
hsvTestColor.hsv = hsvInput;
// @ts-expect-error All channels are required.
hsvTestColor.setHSV({h: 128, s: 128});
// @ts-expect-error Channels must be numbers.
hsvTestColor.setHSV({h: '80', s: 128, v: 192});
// @ts-expect-error Unknown options are rejected.
hsvTestColor.setHSV({h: 128, s: 128, v: 192, extra: true});
