import type { M8File } from '../generated/model';
import { catalogs as c, enumValue } from './values';
type Song = Extract<M8File, {kind: 'song'}>;
type Eq = Song['data']['eqs']['mix'];
const gainDisplay = (value: number) => `${value < 0 ? '-' : ''}${Math.floor(Math.abs(value) / 100).toString().padStart(2, '0')}.${(Math.abs(value) % 100).toString().padStart(2, '0')}`;
function createBand(raw: Eq['lowBand']) {
  const type = enumValue(c.eq_6_5_0_filter_type, raw.filterType);
  const mode = enumValue(c.eq_6_5_0_filter_mode, raw.filterMode);
  return {
    type, mode, frequency: raw.frequency, gain: raw.gain / 100,
    gainHundredths: raw.gain, q: raw.q,
    display: {
      frequency: String(raw.frequency), gain: gainDisplay(raw.gain),
      q: String(raw.q).padStart(2, '0'),
      type: type.label, mode: mode.label,
    } as const,
    raw,
  } as const;
}
function createEq(raw: Eq) {
  return { lowBand: createBand(raw.lowBand), midBand: createBand(raw.midBand),
    highBand: createBand(raw.highBand), raw } as const;
}
/** Shared EQ snapshots; assignments remain separate from bank contents. */
export function createSongEqs(raw: Song['data']['eqs']) {
  return {
    instrument: raw.instrument.map(createEq) as readonly EqView[],
    mix: createEq(raw.mix), modFx: createEq(raw.modFx),
    delay: createEq(raw.delay), reverb: createEq(raw.reverb), raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface EqBandView extends ReturnType<typeof createBand> {}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface EqView extends ReturnType<typeof createEq> {}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface SongEqsView extends ReturnType<typeof createSongEqs> {}
