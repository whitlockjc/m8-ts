// Internal catalog selection from current domain instruments, never caller-supplied type hints.
import {catalogs as c, type Catalog} from './values';
import {midiModulationCatalogs, samplerMidiModeCatalogs, eqTargetCatalog} from '../generated/midi-catalogs';
import type {AnyInstrument} from './models';
export {eqTargetCatalog};
export function midiParameterCatalog(group: number, index: number, instruments: readonly AnyInstrument[]): Catalog {
  if(group===0x0d) return index===0 ? c.midi_mapping_6_5_0_mixer_parameter : {};
  if(group===0x0b) return index===0 ? c.midi_mapping_6_5_0_effects_parameter : {};
  if(group===0x19) return (eqTargetCatalog as Catalog)[index] ? c.midi_mapping_6_5_0_eq_parameter : {};
  if(group!==5) return {};
  const owner=instruments[index];
  if(!owner || owner.type==='none') return {};
  const tables: Record<string,Catalog>={wavsynth:c.midi_mapping_6_5_0_wavsynth_parameter,sampler:c.midi_mapping_6_5_0_sampler_parameter,
    macrosynth:c.midi_mapping_6_5_0_macrosynth_parameter,fm_synth:c.midi_mapping_6_5_0_fm_synth_parameter,
    hypersynth:c.midi_mapping_6_5_0_hypersynth_parameter,external:c.midi_mapping_6_5_0_external_parameter,midi_out:c.midi_mapping_6_5_0_midi_out_parameter};
  const result: Record<number,{readonly id:string;readonly label:string}>={...tables[owner.type]};
  if(owner.type==='sampler') {
    const mode=owner.parameters.playMode.value;
    const route=samplerMidiModeCatalogs.find(r=>mode>=r.minimum && mode<=r.maximum);
    if(route) Object.assign(result,route.catalog);
  }
  for(const route of midiModulationCatalogs) {
    if(route.instrument===owner.type && owner.modulators?.[route.slot]?.type===route.modulationType) Object.assign(result,route.catalog);
  }
  return result;
}
