import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_MacrosynthBody, Instrument602_MacrosynthBody,
} from '../generated/model';
import { catalogs as c, enumValue, unknownEnum, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { MacrosynthModulator } from './modulation';
export type { MacrosynthModulator } from './modulation';
// The shared catalog also contains Wavsynth-only filters. Narrow the public type.
const macrosynthFilters: Pick<typeof c.parameters_6_0_1_filter_type, '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7'> = c.parameters_6_0_1_filter_type;
/** Readable snapshot of a parsed standalone Macrosynth. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function macrosynthView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'macrosynth') {
    throw new TypeError('macrosynthView requires a parsed Macrosynth Instrument file');
  }
  return createMacrosynth({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createMacrosynth(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'macrosynth' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_MacrosynthBody | Instrument602_MacrosynthBody;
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
      shape: enumValue(c.macrosynth_6_0_1_shape, b.params.shape),
      timbre: b.params.timbre, color: b.params.color,
      degrade: b.params.degrade, redux: b.params.redux,
    },
    filter: {
      // The catalog includes Wavsynth-only entries; preserve them as unknown here.
      type: b.filter.type <= 7 ? enumValue(macrosynthFilters, b.filter.type) : unknownEnum(b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly MacrosynthModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface MacrosynthInstrument extends ReturnType<typeof macrosynthView> {}
