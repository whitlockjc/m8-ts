import type { Modulation601_Slot, Modulation601_AhdEnvParams, Modulation601_AdsrEnvParams,
  Modulation601_DrumEnvParams, Modulation601_LfoParams, Modulation601_TrigEnvParams,
  Modulation601_TrackingParams } from '../generated/model';
import { catalogs as c, enumValue } from './values';
import type { EnumValue, Catalog } from './values';
type CommonModulation<C extends Catalog> = { readonly destination: EnumValue<C>; readonly amount: number };
export type Modulator<C extends Catalog> = CommonModulation<C> & (
  | { readonly type: 'ahd_env'; readonly parameters: Readonly<{ attack: number; hold: number; decay: number }> }
  | { readonly type: 'adsr_env'; readonly parameters: Readonly<{ attack: number; decay: number; sustain: number; release: number }> }
  | { readonly type: 'drum_env'; readonly parameters: Readonly<{ peak: number; body: number; decay: number }> }
  | { readonly type: 'lfo'; readonly parameters: Readonly<{ oscillator: EnumValue<typeof c.modulation_6_0_1_lfo_oscillator>; trigger: EnumValue<typeof c.modulation_6_0_1_lfo_trigger>; frequency: number }> }
  | { readonly type: 'trig_env'; readonly parameters: Readonly<{ attack: number; hold: number; decay: number; source: EnumValue<typeof c.modulation_6_0_1_trigger_source> | null }> }
  | { readonly type: 'tracking'; readonly parameters: Readonly<{ source: EnumValue<typeof c.modulation_6_0_1_tracking_source>; lowestValue: number; highestValue: number }> }
);
function modulator<C extends Catalog>(slot: Modulation601_Slot, catalog: C): Modulator<C> {
  const common = { destination: enumValue(catalog, slot.destination), amount: slot.amount };
  const type = enumValue(c.modulation_6_0_1_type, slot.modulationType).id;
  // The validated Kaitai discriminator selects the payload; raw interfaces do not
  // encode that correlation. Assertions are confined to this adapter boundary.
  switch (type) {
    case 'ahd_env': {
      const p = slot.params as Modulation601_AhdEnvParams;
      return { ...common, type, parameters: { attack: p.attack, hold: p.hold, decay: p.decay } };
    }
    case 'adsr_env': {
      const p = slot.params as Modulation601_AdsrEnvParams;
      return { ...common, type, parameters: { attack: p.attack, decay: p.decay, sustain: p.sustain, release: p.release } };
    }
    case 'drum_env': {
      const p = slot.params as Modulation601_DrumEnvParams;
      return { ...common, type, parameters: { peak: p.peak, body: p.body, decay: p.decay } };
    }
    case 'lfo': {
      const p = slot.params as Modulation601_LfoParams;
      return { ...common, type, parameters: { oscillator: enumValue(c.modulation_6_0_1_lfo_oscillator, p.oscillator), trigger: enumValue(c.modulation_6_0_1_lfo_trigger, p.trigger), frequency: p.frequency } };
    }
    case 'trig_env': {
      const p = slot.params as Modulation601_TrigEnvParams;
      return { ...common, type, parameters: { attack: p.attack, hold: p.hold, decay: p.decay, source: p.source === 255 ? null : enumValue(c.modulation_6_0_1_trigger_source, p.source) } };
    }
    case 'tracking': {
      const p = slot.params as Modulation601_TrackingParams;
      return { ...common, type, parameters: { source: enumValue(c.modulation_6_0_1_tracking_source, p.source), lowestValue: p.lowestValue, highestValue: p.highestValue } };
    }
    default: throw new Error('Unsupported modulation type in parsed Instrument');
  }
}

// Context selects the schema catalog; destination code/label maps are generated.
export const destinations = {
  wavsynth: c.wavsynth_6_0_1_destination,
  macrosynth: c.macrosynth_6_0_1_destination,
  sampler: c.sampler_6_0_1_destination,
  midi_out: c.midi_out_6_0_1_destination,
  fm_synth: c.fm_synth_6_0_1_destination,
  hypersynth: c.hypersynth_6_0_1_destination,
  external: c.external_6_0_1_destination,
} as const;
/** Internal parsed-record adapter type.
 * @internal
 */
export type MidiOutModulator = Modulator<typeof destinations.midi_out>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type ExternalModulator = Modulator<typeof destinations.external>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type FmSynthModulator = Modulator<typeof destinations.fm_synth>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type MacrosynthModulator = Modulator<typeof destinations.macrosynth>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type WavsynthModulator = Modulator<typeof destinations.wavsynth>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type SamplerModulator = Modulator<typeof destinations.sampler>;
/** Internal parsed-record adapter type.
 * @internal
 */
export type HypersynthModulator = Modulator<typeof destinations.hypersynth>;
/** Instrument types with four modulation slots and contextual destinations.
 * @category Modulators
 */
export type InstrumentTypeWithModulators = keyof typeof destinations;
export type InstrumentContext<T extends InstrumentTypeWithModulators = InstrumentTypeWithModulators> = Readonly<{
  type: T;
  schemaVersion: '6.0.1' | '6.0.2';
}>;
/** Internal construction from a parsed slot and its owner's context. No file or bytes. */
export function createModulator<T extends InstrumentTypeWithModulators>(
  slot: Modulation601_Slot,
  owner: InstrumentContext<T>,
): Modulator<typeof destinations[T]> {
  if (owner.schemaVersion !== '6.0.1' && owner.schemaVersion !== '6.0.2') {
    throw new TypeError('Unsupported owning instrument format');
  }
  if (!Object.prototype.hasOwnProperty.call(destinations, owner.type)) {
    throw new TypeError('Unsupported owning instrument type');
  }
  return modulator(slot, destinations[owner.type]);
}
