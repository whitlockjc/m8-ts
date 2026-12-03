import type { M8File } from '../generated/model';
import { catalogs as c, enumValue, toggle } from './values';

type MixerSource = Extract<M8File, {kind: 'song'}>['data']['mixer'];
const hex = (value: number) => value.toString(16).toUpperCase().padStart(2, '0');
function sends(raw: MixerSource['sends']) {
  return { modFx: raw.modFx, delay: raw.delay, reverb: raw.reverb } as const;
}
function displaySends(raw: MixerSource['sends']) {
  return { modFx: hex(raw.modFx), delay: hex(raw.delay), reverb: hex(raw.reverb) } as const;
}
function input(volume: number, raw: MixerSource['sends'], optional = false) {
  const visible = !optional || volume !== 0xff;
  return {
    volume, sends: sends(raw),
    display: { volume: visible ? hex(volume) : '--', sendsVisible: visible,
      sends: visible ? displaySends(raw) : null } as const,
  } as const;
}
/** Stored Mixer snapshot; output-jack volume and live meters are outside Song data. */
export function createMixer(raw: MixerSource, scope: Extract<M8File, {kind: 'song'}>['data']['effectsAndScope']['mixLimiterScope']) {
  return {
    volume: raw.mix,
    trackVolumes: [...raw.trackVolumes] as readonly number[],
    sends: sends(raw.sends),
    inputs: {
      analog: input(raw.analogInputVolume, raw.analogInputSends),
      analogDualMono: input(raw.analogDualMonoInputVolume, raw.analogDualMonoInputSends, true),
      usb: input(raw.usbInputVolume, raw.usbInputSends),
    } as const,
    limiter: { amount: raw.limiter, attack: raw.limiterAttack, release: raw.limiterRelease } as const,
    djFilter: { cutoff: raw.djFilter, resonance: raw.djFilterResonance,
      type: enumValue(c.mixer_effects_6_5_0_dj_filter_type, raw.djFilterType) } as const,
    softClip: toggle(raw.softClip),
    ott: raw.ott,
    ottDetails: {
      time: scope.ottTime, color: scope.ottColor,
      display: { time: hex(scope.ottTime), color: hex(scope.ottColor) } as const,
      raw: scope,
    } as const,
    display: {
      volume: hex(raw.mix), trackVolumes: raw.trackVolumes.map(hex) as readonly string[],
      sends: displaySends(raw.sends), limiter: hex(raw.limiter),
      djFilter: hex(raw.djFilter), ott: hex(raw.ott),
    } as const,
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface MixerView extends ReturnType<typeof createMixer> {}
