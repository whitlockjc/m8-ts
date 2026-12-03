import type { M8File } from '../generated/model';
type Theme = Extract<M8File, {kind: 'theme'}>['data'];
const hexByte = (value: number) => value.toString(16).toUpperCase().padStart(2, '0');
function color(raw: Theme['background']) {
  const r = hexByte(raw.r), g = hexByte(raw.g), b = hexByte(raw.b);
  return {
    r: raw.r, g: raw.g, b: raw.b,
    hex: `#${r}${g}${b}`,
    display: { r, g, b } as const,
    raw,
  } as const;
}
/** Stored RGB snapshot. Filename and RGB/HSV editor mode are not file fields. */
/** Internal parsed-record adapter used by domain readers.
 * @internal
 */
export function themeView(file: M8File) {
  if (file.kind !== 'theme') throw new TypeError('themeView requires a parsed Theme file');
  const raw = file.data;
  return {
    colors: {
      background: color(raw.background),
      textEmpty: color(raw.textEmpty), textInfo: color(raw.textInfo),
      textDefault: color(raw.textDefault), textValue: color(raw.textValue),
      textTitles: color(raw.textTitles), playMarkers: color(raw.playMarkers),
      cursor: color(raw.cursor), selection: color(raw.selection),
      scopeSlider: color(raw.scopeSlider), meterLow: color(raw.meterLow),
      meterMid: color(raw.meterMid), meterPeak: color(raw.meterPeak),
    } as const,
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface ThemeView extends ReturnType<typeof themeView> {}
/** Internal parsed-record adapter type.
 * @internal
 */
export type ThemeColor = ReturnType<typeof color>;
