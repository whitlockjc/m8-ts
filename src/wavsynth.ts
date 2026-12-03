import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_WavsynthBody, Instrument602_WavsynthBody,
} from '../generated/model';
import { catalogs as c, enumValue, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { WavsynthModulator } from './modulation';
export type { WavsynthModulator } from './modulation';
/** Readable snapshot of a parsed standalone Wavsynth. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function wavsynthView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'wavsynth') {
    throw new TypeError('wavsynthView requires a parsed Wavsynth Instrument file');
  }
  return createWavsynth({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createWavsynth(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'wavsynth' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_WavsynthBody | Instrument602_WavsynthBody;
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
      shape: enumValue(c.wavsynth_6_0_1_shape, b.params.shape),
      size: b.params.size, mult: b.params.mult, warp: b.params.warp, scan: b.params.scan,
    },
    filter: {
      type: enumValue(c.parameters_6_0_1_filter_type, b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly WavsynthModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface WavsynthInstrument extends ReturnType<typeof wavsynthView> {}
