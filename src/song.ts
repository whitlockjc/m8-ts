import {instrumentRecords} from '../generated/instrument-records';
import type {SamplerInstrument} from './sampler';
import type {WavsynthInstrument} from './wavsynth';
import type {MacrosynthInstrument} from './macrosynth';
import type {FmSynthInstrument} from './fm-synth';
import type {HypersynthInstrument} from './hypersynth';
import type {ExternalInstrument} from './external';
import type {MidiOutInstrument} from './midi-out';
import type {NoneInstrument} from './none';
import type {ProjectView} from './project';
import type {SongTableView} from './table';
import type {ScaleView} from './scale';
import type {MixerView} from './mixer';
import type {SongEqsView} from './eq';
import type {EffectsView} from './effects';
import type {MidiMappingView} from './midi-mapping';
import type {SongRowView} from './song-row';
import type {PhraseView} from './phrase';
import { createSongTable } from './table';
import { createSongRow } from './song-row';
import { createScale } from './scale';
import { createSongEqs } from './eq';
import { createEffects } from './effects';
import { createMixer } from './mixer';
import { createMidiMapping } from './midi-mapping';
import { swingPercentages } from './groove';
import { createProject } from './project';
import { decodePpq } from './ppq';
import { createPhrase } from './phrase';
import type { M8File } from '../generated/model';
import type { InstrumentSource } from './instrument-source';
import { catalogs as c, enumValue } from './values';
import { createHypersynth } from './hypersynth';
import { createSampler } from './sampler';
import { createWavsynth } from './wavsynth';
import { createMacrosynth } from './macrosynth';
import { createFmSynth } from './fm-synth';
import { createExternal } from './external';
import { createMidiOut } from './midi-out';
import { createNone } from './none';

export function createInstrument(source: InstrumentSource) {
  switch (enumValue(c.instrument_6_0_2_type, source.instrument.generalSettings.type).id) {
    case 'hypersynth': return createHypersynth(source);
    case 'sampler': return createSampler(source);
    case 'wavsynth': return createWavsynth(source);
    case 'macrosynth': return createMacrosynth(source);
    case 'fm_synth': return createFmSynth(source);
    case 'external': return createExternal(source);
    case 'midi_out': return createMidiOut(source);
    case 'none': return createNone(source);
    default: throw new TypeError('Unsupported embedded instrument type');
  }
}
/** Readable instrument collection from a parsed Song; no conversion or EQ display inference. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function songView(file: M8File): SongView { return createSongView(file); }
function createSongView(file: M8File) {
  if (file.kind !== 'song') throw new TypeError('songView requires a parsed Song file');
  // Matches the canonical Song schemas' imported Instrument data components.
  const schemaVersion = instrumentRecords[`song:${file.schemaVersion}`].schemaVersion;
  return {
    type: 'song' as const, schemaVersion: file.schemaVersion,
    project: createProject(file.data),
    tables: file.data.tables.map(createSongTable) as readonly (ReturnType<typeof createSongTable>)[],
    scales: file.data.scales.map(createScale) as readonly (ReturnType<typeof createScale>)[],
    mixer: createMixer(file.data.mixer, file.data.effectsAndScope.mixLimiterScope),
    eqs: createSongEqs(file.data.eqs),
    effects: createEffects(file.data.effectsAndScope, file.schemaVersion),
    midiMappings: file.data.midiMappings.map(mapping => createMidiMapping(mapping, file.data.instruments)) as readonly (ReturnType<typeof createMidiMapping>)[],
    instruments: file.data.instruments.map((record, index) => {
      const table = file.data.tables[index];
      if (!table) throw new TypeError(`Missing table for instrument slot ${index}`);
      return createInstrument({schemaVersion, instrument: record, table});
    }),
    grooves: file.data.grooves.map((groove, index) => ({
      ppq: decodePpq(file.data.groovePpqs[index]!),
      steps: groove.steps.map(value => value === 0xff ? null : value) as readonly (number | null)[],
      swing: swingPercentages(groove.steps),
      raw: groove,
    } as const)),
    rows: file.data.rows.map((row, index) => createSongRow(row, file.data.bookmarks[index]!,
      file.schemaVersion === '6.6.2' ? file.data.rowBookmarkColors[index]! : null)),
    chains: file.data.chains.map(chain => ({
      rows: chain.rows.map(row => ({
        phrase: row.phrase === 0xff ? null : row.phrase,
        transpose: row.transpose,
      } as const)) as ReadonlyArray<Readonly<{phrase: number | null; transpose: number}>>,
      raw: chain,
    } as const)),
    phrases: file.data.phrases.map(phrase => createPhrase(phrase, file.data.instruments, schemaVersion)),
    raw: file.data,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface SongView extends ReturnType<typeof createSongView> {
  instruments: (SamplerInstrument | WavsynthInstrument | MacrosynthInstrument | FmSynthInstrument | HypersynthInstrument | ExternalInstrument | MidiOutInstrument | NoneInstrument)[];
  project: ProjectView;
  tables: readonly (SongTableView)[];
  scales: readonly (ScaleView)[];
  mixer: MixerView;
  eqs: SongEqsView;
  effects: EffectsView;
  midiMappings: readonly (MidiMappingView | null)[];
  rows: (SongRowView)[];
  phrases: (PhraseView)[];
}
