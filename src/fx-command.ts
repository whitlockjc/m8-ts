import {catalogs as c} from './values';
import type {EnumValue} from './values';
import {modFxCatalogs} from '../generated/fx-catalogs';

/** @internal Shared schema-derived instrument command catalogs. */
export const instrumentCommands = {
  midi_out: c.midi_out_6_0_1_fx_command,
  external: c.external_6_0_1_fx_command,
  fm_synth: c.fm_synth_6_0_1_fx_command,
  macrosynth: c.macrosynth_6_0_1_fx_command,
  wavsynth: c.wavsynth_6_0_1_fx_command,
  sampler: c.sampler_6_0_1_fx_command,
  hypersynth: c.hypersynth_6_0_1_fx_command,
} as const;
/** A schema-catalog FX choice, including shared, instrument and modulator commands.
 * @category Sequencing
 * @remarks Known choices retain correlated code, ID and label types. Unknown stored
 * command bytes remain explicitly unknown. Applicability requires separate owner context;
 * this type never interprets or changes the numeric argument byte.
 */
export type FXCommandValue = EnumValue<typeof c.sequencing_6_5_0_fx_command>
  | {[K in keyof typeof instrumentCommands]: EnumValue<typeof instrumentCommands[K]>}[keyof typeof instrumentCommands]
  | {[K in keyof typeof modFxCatalogs]: EnumValue<typeof modFxCatalogs[K]>}[keyof typeof modFxCatalogs];
