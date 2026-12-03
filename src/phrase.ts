import type { Sequencing650_Phrase, Instrument601_Data, Instrument602_Data } from '../generated/model';
import type { InstrumentSource } from './instrument-source';
import { catalogs as c, enumValue, unknownEnum } from './values';
import { createCommandResolver } from './table';
import { modFxLayout } from '../generated/fx-catalogs';

/** Static, phrase-local display. Does not simulate playback or incoming track state. */
export function createPhrase(
  raw: Sequencing650_Phrase,
  instruments: readonly (Instrument601_Data | Instrument602_Data)[],
  schemaVersion: InstrumentSource['schemaVersion'],
) {
  let context: number | null = null;
  function resolve(value: number, argument: number) {
    const record = context === null ? undefined : instruments[context];
    const type = record && enumValue(c.instrument_6_0_2_type, record.generalSettings.type).id;
    if (record?.body && type && type !== 'none' && 'modulators' in record.body) {
      const command = createCommandResolver({type, schemaVersion}, record.body.modulators)(value);
      return {command, value: argument} as const;
    }
    const command = value >= modFxLayout.base && value < modFxLayout.base + modFxLayout.slots * modFxLayout.parametersPerSlot
      ? unknownEnum(value) : enumValue(c.sequencing_6_5_0_fx_command, value);
    return {command, value: argument} as const;
  }
  return {
    rows: raw.steps.map(step => {
      if (step.instrument !== 0xff) context = step.instrument < instruments.length ? step.instrument : null;
      // INS can change instrument context. Do not guess its execution order or target.
      if (step.fx.some(fx => enumValue(c.sequencing_6_5_0_fx_command, fx.command).id === 'instrument')) context = null;
      const row = {
        note: step.note === 255 ? null : enumValue(c.sequencing_6_5_0_note, step.note),
        volume: step.volume === 0xff ? null : step.volume,
        instrument: step.instrument === 0xff ? null : step.instrument,
        fx: step.fx.map(fx => resolve(fx.command, fx.value)),
      } as const;
      return row;
    }),
    raw,
  };
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface PhraseView extends ReturnType<typeof createPhrase> {}
