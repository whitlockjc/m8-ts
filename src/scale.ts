import type { M8File } from '../generated/model';
type Scale = Extract<M8File, {kind: 'scale'}>['data'];
/** Scale names use either zero or FF termination; raw padding stays intact. */
export function scaleName(bytes: Uint8Array): string | null {
  const end = bytes.findIndex(value => value === 0 || value === 0xff);
  const text = bytes.slice(0, end < 0 ? undefined : end);
  return text.every(value => value < 128) ? String.fromCharCode(...text) : null;
}
const offsetDisplay = (value: number) => `${value < 0 ? '-' : ''}${Math.floor(Math.abs(value) / 100).toString().padStart(2, '0')}.${(Math.abs(value) % 100).toString().padStart(2, '0')}`;
/** Shared record snapshot; key and slot belong to the containing Song. */
export function createScale(raw: Scale) {
  const tuningHz = 440 + raw.tuningOffset;
  return {
    name: scaleName(raw.name), enabledNotes: raw.enabledNotes,
    tuningOffsetHz: raw.tuningOffset, tuningHz,
    intervals: raw.intervals.map((interval, index) => {
      const enabled = (raw.enabledNotes & (1 << index)) !== 0;
      return {
        enabled, offset: interval.offset / 100, offsetHundredths: interval.offset,
        display: { enabled: enabled ? 'ON' : '--', offset: enabled ? offsetDisplay(interval.offset) : null } as const,
        raw: interval,
      } as const;
    }) as readonly ScaleIntervalSnapshot[],
    display: { tuning: Number.isFinite(tuningHz) ? tuningHz.toFixed(2) : null } as const,
    raw,
  } as const;
}
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function scaleView(file: M8File) {
  if (file.kind !== 'scale') throw new TypeError('scaleView requires a parsed Scale file');
  return createScale(file.data);
}
// Keep interval inference independent of createScale's return type.
/** Internal parsed-record adapter type.
 * @internal
 */
export type ScaleIntervalSnapshot = Readonly<{
  enabled: boolean; offset: number; offsetHundredths: number;
  display: Readonly<{enabled: 'ON' | '--'; offset: string | null}>;
  raw: Scale['intervals'][number];
}>;
/** Internal parsed-record adapter type.
 * @internal
 */
export interface ScaleView extends ReturnType<typeof createScale> {}
