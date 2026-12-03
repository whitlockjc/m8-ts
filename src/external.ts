import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_ExternalBody, Instrument602_ExternalBody,
} from '../generated/model';
import { catalogs as c, enumValue, unknownEnum, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { ExternalModulator } from './modulation';
export type { ExternalModulator } from './modulation';
// The shared catalog also contains Wavsynth-only filters. Narrow the public type.
const externalFilters: Pick<typeof c.parameters_6_0_1_filter_type, '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7'> = c.parameters_6_0_1_filter_type;
/** Readable snapshot of a parsed standalone External. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function externalView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'external') {
    throw new TypeError('externalView requires a parsed External Instrument file');
  }
  return createExternal({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createExternal(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'external' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_ExternalBody | Instrument602_ExternalBody;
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
      input: enumValue(c.external_6_0_1_input, b.params.input),
      port: enumValue(c.external_6_0_1_port, b.params.port),
      channel: b.params.channel,
      bank: b.params.bank === 0xff ? null : b.params.bank,
      programChange: b.params.programChange === 0xff ? null : b.params.programChange,
      customCcs: b.params.customCcs.map(cc => ({
        cc: cc.cc, value: cc.value === 0xff ? null : cc.value,
      } as const)),
    },
    filter: {
      // The catalog includes Wavsynth-only entries; preserve them as unknown here.
      type: b.filter.type <= 7 ? enumValue(externalFilters, b.filter.type) : unknownEnum(b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly ExternalModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface ExternalInstrument extends ReturnType<typeof externalView> {}
