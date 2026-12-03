import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_HypersynthBody, Instrument602_HypersynthBody,
  Hypersynth601_ChordIntervals,
} from '../generated/model';
import { catalogs as c, enumValue, unknownEnum, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { HypersynthModulator } from './modulation';
export type { HypersynthModulator } from './modulation';
// The shared catalog also contains Wavsynth-only filters. Narrow the public type.
const hypersynthFilters: Pick<typeof c.parameters_6_0_1_filter_type, '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7'> = c.parameters_6_0_1_filter_type;
const intervals = (p: Hypersynth601_ChordIntervals): readonly number[] => [p.interval1, p.interval2, p.interval3, p.interval4, p.interval5, p.interval6];
/** Readable snapshot of a parsed standalone Hypersynth. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function hypersynthView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'hypersynth') {
    throw new TypeError('hypersynthView requires a parsed Hypersynth Instrument file');
  }
  return createHypersynth({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createHypersynth(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'hypersynth' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_HypersynthBody | Instrument602_HypersynthBody;
  const end = g.name.indexOf(0);
  const nameBytes = g.name.slice(0, end === -1 ? undefined : end);
  // Only ASCII display names are interpreted in this slice. Preserve the original
  // name range in raw; do not silently replace unrecognized leading bytes.
  const name = nameBytes.every(value => value < 128) ? String.fromCharCode(...nameBytes) : null;
  return {
    ...owner, name,
    transpose: toggle(g.transpose), tableTick: g.tableTic,
    eqIndex: b.eq === 0x80 ? null : b.eq,
    parameters: {
      shape: 'shape' in b ? enumValue(c.hypersynth_6_0_2_shape, b.shape) : undefined,
      shift: b.params.shift, swarm: b.params.swarm, width: b.params.width, subosc: b.params.subosc,
      scaleIndex: b.params.scale,
      currentChord: { index: b.params.currentChord.index, intervals: intervals(b.params.currentChord.intervals) },
      chords: b.chords.map(chord => ({ enabledIntervals: chord.enabledIntervals, intervals: intervals(chord.intervals) })),
    },
    filter: {
      // The catalog includes Wavsynth-only entries; preserve them as unknown here.
      type: b.filter.type <= 7 ? enumValue(hypersynthFilters, b.filter.type) : unknownEnum(b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly HypersynthModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface HypersynthInstrument extends ReturnType<typeof hypersynthView> {}
