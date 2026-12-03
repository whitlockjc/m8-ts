/** Canonical, fixture-verified defaults. This module is private to the package. */
import type {ScaleOptions, ColorOptions, EQBandOptions, TableRowOptions, PhraseRowOptions, ChainRowOptions, FXOptions} from './models';
declare function require(id: string): unknown;
type ScaleDefaults = Required<Omit<ScaleOptions, 'intervals'>> & {
  intervals: readonly {enabled: boolean; offset: number}[];
};
type ThemeDefaults = Record<'background' | 'textEmpty' | 'textInfo' | 'textDefault' |
  'textValue' | 'textTitles' | 'playMarkers' | 'cursor' | 'selection' | 'scopeSlider' |
  'meterLow' | 'meterMid' | 'meterPeak', ColorOptions>;
interface DefaultTypes { scale: ScaleDefaults; theme: ThemeDefaults }
interface DefaultDocument {formatVersion: number; kind: string; schemaVersion: string; data: unknown}
const documents = require('../../generated/defaults.json') as Record<string, DefaultDocument>;
/** Schema selection precedes lookup. Return detached values, never shared mutable defaults. */
export function defaultData<K extends keyof DefaultTypes>(kind: K, version: string): DefaultTypes[K] {
  const document = documents[`${kind}/${version}/default`];
  if (!document || document.formatVersion !== 1 || document.kind !== kind || document.schemaVersion !== version)
    throw new Error(`Missing canonical ${kind} defaults for schema ${version}`);
  // Build-time checks validate the complete document against the shared object schema.
  return JSON.parse(JSON.stringify(document.data)) as DefaultTypes[K];
}

/** Both supported Song layouts import the 6.5.0 EQ component. Profile data is
 * verified across both layouts; no Song-version default is inferred here. */
export function eqDefaultData(profile: string): Record<'lowBand'|'midBand'|'highBand', EQBandOptions> {
  const document = documents[`eq/6.5.0/${profile}`];
  if (!document || document.formatVersion !== 1 || document.kind !== 'eq')
    throw new Error(`Missing canonical EQ defaults for profile ${profile}`);
  return JSON.parse(JSON.stringify(document.data));
}

/** Shared sequencing layout defaults; both supported Songs use this component. */
export function tableDefaultData(): {rows: (Required<TableRowOptions> & {fx1: Required<FXOptions>; fx2: Required<FXOptions>; fx3: Required<FXOptions>})[]} {
  const document = documents['song/6.5.0/default'];
  if (!document || document.formatVersion !== 1 || document.kind !== 'song' || document.schemaVersion !== '6.5.0')
    throw new Error('Missing canonical Song defaults for the shared sequencing component');
  const table = (document.data as {tables: unknown[]}).tables[0];
  return JSON.parse(JSON.stringify(table));
}

/** Detached default Phrase from the shared sequencing component. */
export function phraseDefaultData(): {rows: Required<PhraseRowOptions>[]} {
  const document = documents['song/6.5.0/default'];
  if (!document || document.formatVersion !== 1 || document.kind !== 'song' || document.schemaVersion !== '6.5.0')
    throw new Error('Missing canonical Song defaults for the shared sequencing component');
  return JSON.parse(JSON.stringify((document.data as {phrases: unknown[]}).phrases[0]));
}

/** Detached default Chain from the shared sequencing component. */
export function chainDefaultData(): {rows: Required<ChainRowOptions>[]} {
  const document = documents['song/6.5.0/default'];
  if (!document || document.formatVersion !== 1 || document.kind !== 'song' || document.schemaVersion !== '6.5.0')
    throw new Error('Missing canonical Song defaults for the shared sequencing component');
  return JSON.parse(JSON.stringify((document.data as {chains: unknown[]}).chains[0]));
}

/** Private projection from build-validated object data. Never return shared mutable data. */
export function canonicalDefaults<T>(key: string, path: readonly (string|number)[] = []): T {
  const document = documents[key];
  if (!document || document.formatVersion !== 1) throw new Error(`Missing canonical defaults: ${key}`);
  let value: unknown = document.data;
  for(const part of path) value=(value as Record<string|number,unknown>)[part];
  if(value===undefined) throw new Error(`Missing canonical defaults: ${key}/${path.join('/')}`);
  return JSON.parse(JSON.stringify(value)) as T;
}
/** Complete validated option keys shallowly; child constructors complete nested options. */
export function completeDefaults<T extends object>(input: object, defaults: T): T {
  const supplied=input as Record<string,unknown>;
  return Object.fromEntries(Object.keys(defaults).map(key=>[key,supplied[key]===undefined?(defaults as Record<string,unknown>)[key]:supplied[key]])) as T;
}
