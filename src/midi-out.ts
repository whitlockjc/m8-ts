import type { InstrumentSource } from './instrument-source';
import type {
  M8File, Instrument601_MidiOutBody, Instrument602_MidiOutBody,
} from '../generated/model';
import { catalogs as c, enumValue, toggle } from './values';
import { createModulator } from './modulation';
import { createInstrumentTable } from './table';
import type { MidiOutModulator } from './modulation';
export type { MidiOutModulator } from './modulation';
/** Readable snapshot of a parsed standalone MidiOut. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function midiOutView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'midi_out') {
    throw new TypeError('midiOutView requires a parsed MidiOut Instrument file');
  }
  return createMidiOut({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createMidiOut(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'midi_out' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const b = raw.body as Instrument601_MidiOutBody | Instrument602_MidiOutBody;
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
      port: enumValue(c.midi_out_6_0_1_port, b.params.port),
      channel: b.params.channel,
      bank: b.params.bank === 0xff ? null : b.params.bank,
      programChange: b.params.programChange === 0xff ? null : b.params.programChange,
      customCcs: b.params.customCcs.map(cc => ({
        cc: cc.cc === 0xff ? null : cc.cc, value: cc.value === 0xff ? null : cc.value,
      } as const)),
    },
    modulators: b.modulators.map(slot => createModulator(slot, owner)) as readonly MidiOutModulator[],
    table: createInstrumentTable(source.table, owner, b.modulators), raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface MidiOutInstrument extends ReturnType<typeof midiOutView> {}
