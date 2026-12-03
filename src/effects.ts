import type { M8File } from '../generated/model';
import { catalogs as c, enumValue } from './values';
type Song = Extract<M8File, {kind: 'song'}>;
const hex = (value: number) => value.toString(16).toUpperCase().padStart(2, '0');
/** Effects snapshot in stored units, with separate page formatting. */
export function createEffects(raw: Song['data']['effectsAndScope'], version: Song['schemaVersion']) {
  // Resolve each catalog separately: structural inference can otherwise erase COMB.
  const type = version === '6.6.2'
    ? enumValue(c.mixer_effects_6_6_2_mod_fx_type, raw.modFxType)
    : enumValue(c.mixer_effects_6_5_0_mod_fx_type, raw.modFxType);
  const modFx = raw.modFx, delay = raw.delay, reverb = raw.reverb;
  return {
    modFx: {
      type, depth: modFx.depth, frequency: modFx.frequency, width: modFx.width, reverbSend: modFx.reverbSend,
      display: { type: type.known ? `${hex(type.value)} ${type.label}` : hex(type.value),
        depthFrequency: `${hex(modFx.depth)}:${hex(modFx.frequency)}`, width: hex(modFx.width), reverbSend: hex(modFx.reverbSend) } as const,
    } as const,
    delay: {
      timeLeft: delay.timeLeft, timeRight: delay.timeRight, feedback: delay.feedback, width: delay.width, reverbSend: delay.reverbSend,
      display: { time: `${hex(delay.timeLeft)}:${hex(delay.timeRight)}`, feedback: hex(delay.feedback), width: hex(delay.width), reverbSend: hex(delay.reverbSend) } as const,
    } as const,
    reverb: {
      roomSize: reverb.roomSize, decay: reverb.decay, shimmer: reverb.shimmer, depth: reverb.depth, frequency: reverb.frequency, width: reverb.width,
      display: { roomSize: hex(reverb.roomSize), decayShimmer: `${hex(reverb.decay)}:${hex(reverb.shimmer)}`,
        depthFrequency: `${hex(reverb.depth)}:${hex(reverb.frequency)}`, width: hex(reverb.width) } as const,
    } as const,
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface EffectsView extends ReturnType<typeof createEffects> {}
