import type { Instrument601_Data, Instrument602_Data, Table601 } from '../generated/model';
/** Internal parsed-record input. Callers supply the schema-selected data; no fabricated file or bytes. */
/** Internal parsed-record adapter type.
 * @internal
 */
export type InstrumentSource = Readonly<{
  schemaVersion: '6.0.1' | '6.0.2';
  instrument: Instrument601_Data | Instrument602_Data;
  table: Table601;
}>;
