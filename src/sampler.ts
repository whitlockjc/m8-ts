import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_SamplerBody, Instrument602_SamplerBody,
} from '../generated/model';
import { catalogs as c, enumValue, unknownEnum, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { SamplerModulator } from './modulation';
export type { SamplerModulator } from './modulation';
// The shared catalog also contains Wavsynth-only filters. Narrow the public type.
const samplerFilters: Pick<typeof c.parameters_6_0_1_filter_type, '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7'> = c.parameters_6_0_1_filter_type;
/** Readable snapshot of a parsed standalone Sampler. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function samplerView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'sampler') {
    throw new TypeError('samplerView requires a parsed Sampler Instrument file');
  }
  return createSampler({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createSampler(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'sampler' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_SamplerBody | Instrument602_SamplerBody;
  const end = g.name.indexOf(0);
  const nameBytes = g.name.slice(0, end === -1 ? undefined : end);
  // Only ASCII display names are interpreted in this slice. Preserve the original
  // name range in raw; do not silently replace unrecognized leading bytes.
  const name = nameBytes.every(value => value < 128) ? String.fromCharCode(...nameBytes) : null;
  const playMode = enumValue(c.sampler_6_0_1_play_mode, b.params.playMode);
  return {
    ...owner, name,
    transpose: toggle(g.transpose), tableTick: g.tableTic,
    eqIndex: b.eq === 0x80 ? null : b.eq,
    parameters: {
      modeAmount: b.params.modeValue,
      playMode,
      modeAmountLabel: samplerModeAmountLabel(playMode.value),
      slice: b.params.slice, start: b.params.start, loopStart: b.params.loopStart,
      length: b.params.length, degrade: b.params.degrade,
      samplePath: b.samplePath.path,
    },
    filter: {
      // The catalog includes Wavsynth-only entries; preserve them as unknown here.
      type: b.filter.type <= 7 ? enumValue(samplerFilters, b.filter.type) : unknownEnum(b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly SamplerModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface SamplerInstrument extends ReturnType<typeof samplerView> {}

/** Internal shared label interpretation for readable and editable Samplers. */
export function samplerModeAmountLabel(mode: number): 'DETUNE' | 'STEPS' | 'BPM' | null {
  return mode < 0 || mode > 0x0e ? null : mode <= 0x08 ? 'DETUNE' : mode <= 0x0b ? 'STEPS' : 'BPM';
}
