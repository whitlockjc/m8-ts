import type { InstrumentSource } from './instrument-source';
import type {
  M8File,
} from '../generated/model';
import { catalogs as c, enumValue } from './values';
/** Readable snapshot of a parsed standalone None. No editing or conversion. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function noneView(file: M8File) {
  if (file.kind !== 'instrument' || enumValue(c.instrument_6_0_2_type, file.data.instrument.generalSettings.type).id !== 'none') {
    throw new TypeError('noneView requires a parsed None Instrument file');
  }
  return createNone({schemaVersion: file.schemaVersion, instrument: file.data.instrument, table: file.data.table});
}
/** Internal adapter shared by standalone and embedded parsed records. */
export function createNone(source: InstrumentSource) {
  const owner = Object.freeze({ type: 'none' as const, schemaVersion: source.schemaVersion });
  const raw = source.instrument;
  const g = raw.generalSettings;
  const end = g.name.indexOf(0);
  const nameBytes = g.name.slice(0, end === -1 ? undefined : end);
  // Only ASCII display names are interpreted in this slice. Preserve the original
  // name range in raw; do not silently replace unrecognized leading bytes.
  const name = nameBytes.every(value => value < 128) ? String.fromCharCode(...nameBytes) : null;
  return {
    ...owner, name,
    raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface NoneInstrument extends ReturnType<typeof noneView> {}
