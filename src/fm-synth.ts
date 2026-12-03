import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_FmSynthBody, Instrument602_FmSynthBody,
} from '../generated/model';
import { catalogs as c, enumValue, unknownEnum, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { FmSynthModulator } from './modulation';
export type { FmSynthModulator } from './modulation';
// The shared catalog also contains Wavsynth-only filters. Narrow the public type.
const fmSynthFilters: Pick<typeof c.parameters_6_0_1_filter_type, '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7'> = c.parameters_6_0_1_filter_type;
/** Readable snapshot of a parsed standalone FmSynth. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function fmSynthView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'fm_synth') {
    throw new TypeError('fmSynthView requires a parsed FmSynth Instrument file');
  }
  return createFmSynth({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createFmSynth(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'fm_synth' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_FmSynthBody | Instrument602_FmSynthBody;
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
      algorithm: enumValue(c.fm_synth_6_0_1_algorithm, b.params.algo),
      operators: (['operator1', 'operator2', 'operator3', 'operator4'] as const).map(key => ({
        shape: enumValue(c.fm_synth_6_0_1_operator_shape, b.params.operatorShapes[key]),
        ratio: b.params.operatorRatios[key].ratio,
        ratioFine: b.params.operatorRatios[key].ratioFine,
        level: b.params.operatorLevels[key].level,
        feedback: b.params.operatorLevels[key].feedback,
        modA: b.params.operatorModA[key] === 0 ? null : enumValue(c.fm_synth_6_0_1_operator_mod_slot, b.params.operatorModA[key]),
        modB: b.params.operatorModB[key] === 0 ? null : enumValue(c.fm_synth_6_0_1_operator_mod_slot, b.params.operatorModB[key]),
      } as const)),
      modValues: [b.params.mods.mod1, b.params.mods.mod2, b.params.mods.mod3, b.params.mods.mod4] as const,
    },
    filter: {
      // The catalog includes Wavsynth-only entries; preserve them as unknown here.
      type: b.filter.type <= 7 ? enumValue(fmSynthFilters, b.filter.type) : unknownEnum(b.filter.type),
      cutoff: b.filter.cutoff, resonance: b.filter.resonance,
    },
    amplifier: { amount: b.amp.amp, limit: enumValue(c.parameters_6_0_1_limit_type, b.amp.limit), pan: b.amp.pan },
    mixer: { dry: b.mixer.dry, modFx: b.mixer.modFx, delay: b.mixer.delay, reverb: b.mixer.reverb },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly FmSynthModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface FmSynthInstrument extends ReturnType<typeof fmSynthView> {}
