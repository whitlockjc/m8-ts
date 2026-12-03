import { scaleName } from './scale';
import { createMidiSettings } from './midi-settings';
import type { M8File } from '../generated/model';
import { catalogs as c, enumValue } from './values';

function name(bytes: Uint8Array, terminator: number): string | null {
  const end = bytes.indexOf(terminator);
  const text = bytes.slice(0, end < 0 ? undefined : end);
  return text.every(value => value < 128) ? String.fromCharCode(...text) : null;
}

/** Project-page snapshot; raw fields retain padding, MIDI settings and unknown bytes. */
export function createProject(data: Extract<M8File, {kind: 'song'}>['data']) {
  const raw = data.projectSettings;
  const index = raw.scale & 0x0f;
  const scale = data.scales[index];
  if (!scale) throw new TypeError(`Missing scale slot ${index}`);
  return {
    name: name(raw.name, 0),
    tempo: raw.tempo,
    transpose: raw.transpose,
    groove: raw.groove,
    scale: {
      index,
      key: enumValue(c.project_6_5_0_scale_key, raw.scale >>> 4),
      name: scaleName(scale.name),
      raw: scale,
    } as const,
    liveQuantize: raw.liveQuantize === 0
      ? { mode: 'chain_length' as const }
      : { mode: 'steps' as const, steps: raw.liveQuantize },
    midi: createMidiSettings(raw.midiSettings),
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface ProjectView extends ReturnType<typeof createProject> {}
