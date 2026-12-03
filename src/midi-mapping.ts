import { midiModulationCatalogs, samplerMidiModeCatalogs, eqTargetCatalog } from '../generated/midi-catalogs';
import type { MidiMapping650_Mapping, Instrument601_WavsynthBody, Instrument602_WavsynthBody, Instrument601_SamplerBody, Instrument602_SamplerBody, Instrument601_HypersynthBody, Instrument602_HypersynthBody, Instrument601_MacrosynthBody, Instrument602_MacrosynthBody, Instrument601_FmSynthBody, Instrument602_FmSynthBody, Instrument601_ExternalBody, Instrument602_ExternalBody, Instrument601_MidiOutBody, Instrument602_MidiOutBody } from '../generated/model';
import type { InstrumentSource } from './instrument-source';
import { catalogs as c, enumValue, unknownEnum, type EnumValue } from './values';
const hex = (value: number) => value.toString(16).toUpperCase().padStart(2, '0');

/** Saved mapping snapshot. MIDI parameter codes have their own partial catalogs. */
export function createMidiMapping(raw: MidiMapping650_Mapping,
  instruments: readonly InstrumentSource['instrument'][]) {
  if (raw.channel === 0) return null;
  const group = enumValue(c.midi_mapping_6_5_0_destination_type, raw.destinationType);
  const index = raw.destinationIndex;
  let parameter: EnumValue = unknownEnum(raw.destinationParameter);
  let prefix: string | undefined;
  switch (group.id) {
    case 'instrument': {
      const owner = instruments[index];
      const type = owner && enumValue(c.instrument_6_0_2_type, owner.generalSettings.type).id;
      if ((type === 'wavsynth' || type === 'sampler' || type === 'hypersynth' || type === 'macrosynth' || type === 'fm_synth' || type === 'external' || type === 'midi_out') && owner) {
        const body = owner.body as Instrument601_WavsynthBody | Instrument602_WavsynthBody | Instrument601_SamplerBody | Instrument602_SamplerBody | Instrument601_HypersynthBody | Instrument602_HypersynthBody | Instrument601_MacrosynthBody | Instrument602_MacrosynthBody | Instrument601_FmSynthBody | Instrument602_FmSynthBody | Instrument601_ExternalBody | Instrument602_ExternalBody | Instrument601_MidiOutBody | Instrument602_MidiOutBody;
        if (type === 'wavsynth') {
          parameter = enumValue(c.midi_mapping_6_5_0_wavsynth_parameter, raw.destinationParameter);
        } else if (type === 'midi_out') {
          parameter = enumValue(c.midi_mapping_6_5_0_midi_out_parameter, raw.destinationParameter);
        } else if (type === 'external') {
          parameter = enumValue(c.midi_mapping_6_5_0_external_parameter, raw.destinationParameter);
        } else if (type === 'fm_synth') {
          parameter = enumValue(c.midi_mapping_6_5_0_fm_synth_parameter, raw.destinationParameter);
        } else if (type === 'macrosynth') {
          parameter = enumValue(c.midi_mapping_6_5_0_macrosynth_parameter, raw.destinationParameter);
        } else if (type === 'hypersynth') {
          parameter = enumValue(c.midi_mapping_6_5_0_hypersynth_parameter, raw.destinationParameter);
        } else {
          parameter = enumValue(c.midi_mapping_6_5_0_sampler_parameter, raw.destinationParameter);
          if (!parameter.known) {
            const playMode = (body as Instrument601_SamplerBody | Instrument602_SamplerBody).params.playMode;
            const route = samplerMidiModeCatalogs.find(route => playMode >= route.minimum && playMode <= route.maximum);
            if (route) parameter = enumValue(route.catalog, raw.destinationParameter);
          }
        }
        if (!parameter.known) {
          for (const route of midiModulationCatalogs) {
            const modulator = body.modulators[route.slot];
            if (route.instrument !== type || !modulator) continue;
            const modType = enumValue(c.modulation_6_0_1_type, modulator.typeAndDestination >> 4);
            if (modType.id !== route.modulationType) continue;
            const candidate = enumValue(route.catalog, raw.destinationParameter);
            if (candidate.known) { parameter = candidate; break; }
          }
        }
      }
      if (owner) prefix = `I${hex(index)}`;
      break;
    }
    case 'mixer':
      parameter = enumValue(c.midi_mapping_6_5_0_mixer_parameter, raw.destinationParameter);
      if (index === 0) prefix = `M${hex(raw.destinationParameter)}`;
      break;
    case 'eq': {
      parameter = enumValue(c.midi_mapping_6_5_0_eq_parameter, raw.destinationParameter);
      const target = enumValue(eqTargetCatalog, index);
      if (target.known) prefix = `Q${target.label}`;
      break;
    }
    case 'effects':
      parameter = enumValue(c.midi_mapping_6_5_0_effects_parameter, raw.destinationParameter);
      if (index === 0) prefix = `X${hex(raw.destinationParameter)}`;
      break;
  }
  const control = raw.controlNumber <= 127 ? raw.controlNumber
    : enumValue(c.midi_mapping_6_5_0_touch_control, raw.controlNumber);
  return {
    channel: raw.channel,
    control,
    range: { minimum: raw.minimumValue, maximum: raw.maximumValue } as const,
    destination: { group, index, parameter,
      label: prefix !== undefined && parameter.known ? `${prefix}:${parameter.label}` : undefined,
    } as const,
    display: {
      channel: raw.channel === 17 ? 'AL' : String(raw.channel).padStart(2, '0'),
      control: typeof control === 'number' ? String(control).padStart(3, '0') : control.label,
      range: `${hex(raw.minimumValue)}→${hex(raw.maximumValue)}`,
    } as const,
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export type MidiMappingView = NonNullable<ReturnType<typeof createMidiMapping>>;
