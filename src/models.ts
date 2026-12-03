import {defaultData, eqDefaultData, tableDefaultData, phraseDefaultData, chainDefaultData, canonicalDefaults, completeDefaults} from './defaults';
import {transferSongEncoding} from './song-encoding';
import {songDirectories} from '../generated/song-directory';
import {transferInstrumentEncoding, transferParameterEncoding, markEmptySongName} from './instrument-encoding';
import {transferThemeEncoding} from './theme-encoding';
import {transferScaleEncoding} from './scale-encoding';
import type {SchemaVersion} from './schema-context';
import {bindSchema, schemaOf, schemaEntry, selectSchema, childSchema, requireSchema, type SchemaOptions, type SchemaContext} from './schema-context';
import {fileMetadata, recordMetadata} from './metadata';
import {isByteArray} from './bytes';
import {midiParameterCatalog, eqTargetCatalog} from './midi-destination';
import {Ppq, decodePpq} from './ppq';
import {swingPercentages} from './groove';
import {resolveTableCommand, requiresInstrument, instrumentCommandName} from './table';
import type {FXCommandValue} from './fx-command';
import {destinations as modulationDestinations} from './modulation';
import type {InstrumentTypeWithModulators} from './modulation';
import {samplerModeAmountLabel} from './sampler';
import {display} from './display';
import {resolveEnum, resolveNullableEnum} from './enum-resolution';
import {catalogs, enumValue, unknownEnum} from './values';
import type {EnumValue} from './values';
import {validationRules} from '../generated/validation-rules';
import {collectionSizes} from '../generated/collection-sizes';
import type {FixedTuple, FixedCollections} from './collections';
import {stableCollection, updateCollection} from './collections';
import {validationAt, validationChild, type ValidationLocation, atValidationPath, validationProperty, validationLocation, rebaseValidationError, validationError, M8ValidationError, validateConstructor as validateStorageConstructor, withType} from './validation';
import {immutableSnapshot, cloneDomain} from './immutable';
import type {Firmware} from './parser';
import type {SongView} from './song';
import type {ScaleView} from './scale';
import type {ThemeView} from './theme';
import type {createInstrument} from './song';

/** Public values exclude parser records and component-version implementation details. */
export type Readable<T> = T extends EQ ? EQ : T extends EQBand ? EQBand : T extends Uint8Array ? Uint8Array : T extends readonly (infer U)[] ? readonly Readable<U>[] : T extends object
  ? {readonly [K in keyof T as K extends 'raw' | 'schemaVersion' ? never : K]: K extends 'command' ? Readable<T[K]> | number : Readable<T[K]>} : T;
export type FileKind = 'song' | 'instrument' | 'scale' | 'theme';
/** Original stored bytes, not serialized edited state. @category Values and Metadata */
export interface FileSource {
  /** A fresh defensive copy on access. Mutating it does not edit the document. */
  readonly bytes: Uint8Array;
}
/** Original file information. New or embedded resources may lack a standalone source.
 * @category Values and Metadata
 */
export interface FileMetadata<K extends FileKind = FileKind> {
  /** Portable file kind; use instanceof to narrow the outer domain object. */
  readonly kind: K;
  /** Original file-header schema version, not the creating firmware release. */
  readonly schemaVersion?: string;
  /** Registered firmware targets compatible with the original file schema; empty when no provenance is attached. */
  readonly compatibleFirmware: readonly Firmware[];
  /** Original standalone input, when available. Never updated by edits. */
  readonly source?: FileSource;
}
/** Original instrument record provenance, shared by standalone and embedded instruments.
 * @remarks Source bytes cover only the instrument record, excluding the standalone header
 * and the separately stored table. They retain unknown bytes and never change after edits.
 * New instruments have neither schemaVersion nor source. This is not a writing target.
 * @category Values and Metadata
 */
export interface InstrumentMetadata {
  /** Schema version of the instrument record, not the containing Song or firmware version. */
  readonly schemaVersion?: string;
  /** Original record bytes. Each access returns an independent copy. */
  readonly source?: FileSource;
}
const instrumentMetadata = new WeakMap<Instrument, InstrumentMetadata>();
const emptyInstrumentMetadata: InstrumentMetadata = Object.freeze({});
/** @internal Source metadata accepted only by internal reader and clone hydration.
 * @remarks Fields are captured once and copied independently. Supplied schema versions must be
 * registered for the file kind. Omitted compatibleFirmware is derived when a version is given;
 * explicit targets must be unique and compatible. A matching kind on existing FileMetadata is
 * accepted for copying. Extra fields and mismatched kinds are rejected. Source bytes are original
 * provenance, not serialized edits or a request to convert versions.
 * @category Values and Metadata
 */
export interface MetadataOptions extends Partial<Omit<FileMetadata, 'kind'>> {}
const metadata = fileMetadata;
const constructionSources = new WeakMap<object, MetadataOptions>();
function withSource<T extends object>(value:T, source:MetadataOptions):T { const copy=preserveEnums(value instanceof Song ? readable(value) as T : value instanceof Theme ? Object.fromEntries(themeColorRoles.map(key=>[key,value[key]])) as T : {...value}); constructionSources.set(copy,source); return transferSongEncoding(value,copy); }
function readable(value: unknown, ancestors = new WeakSet<object>()): unknown {
  assertDomainInput(value, 'Constructor');
  if (!value || typeof value !== 'object' || isByteArray(value)) return value;
  if (value instanceof HypersynthParameters) {
    const state = hypersynthStateOf(value);
    return {...state, shape: state.shape === undefined ? undefined : enumValue(catalogs.hypersynth_6_0_2_shape, state.shape)};
  }
  if (value instanceof ExternalParameters) {
    const {cca, ccb, ccc, ccd, ...fields} = value;
    return {...fields, customCcs: [cca, ccb, ccc, ccd]};
  }
  if (value instanceof MIDIOutParameters) {
    const {cca, ccb, ccc, ccd, cce, ccf, ccg, cch, cci, ccj, ...fields} = value;
    return transferParameterEncoding(value,{...fields, customCcs: [cca, ccb, ccc, ccd, cce, ccf, ccg, cch, cci, ccj]});
  }
  if (value instanceof SamplerParameters) { const {sliceLabel, ...fields} = value; return transferParameterEncoding(value, fields); }
  if (value instanceof Color) return colorStateOf(value);
  if (value instanceof Theme) return {colors: Object.fromEntries(themeColorRoles.map(key => [key, colorStateOf(value[key])]))};
  if (value instanceof Scale) return scaleStateOf(value);
  if (value instanceof SongRow) return songRowStateOf(value);
  if (value instanceof EQBand) return eqBandStateOf(value);
  if (value instanceof EQ) return {lowBand:eqBandStateOf(value.lowBand),midBand:eqBandStateOf(value.midBand),highBand:eqBandStateOf(value.highBand)};
  if (value instanceof MIDIMapping) return midiMappingStateOf(value);
  if (value instanceof MIDISettings) { const {input,...rest}=value; return readable({...rest,trackInput:Object.values(input.tracks),mode:input.mode,programChange:input.programChange},ancestors); }
  if (value instanceof MIDISyncParameters || value instanceof MIDIRecordingParameters || value instanceof MIDITrackInputParameters) return readable({...value},ancestors);
  if (value instanceof Mixer) return readable(mixerStateOf(value),ancestors);
  if (value instanceof ModFX || value instanceof Delay || value instanceof Reverb) return readable(effectStateOf(value),ancestors);
  if (value instanceof MixerSendsParameters || value instanceof AnalogInputParameters || value instanceof USBInputParameters || value instanceof MixerLimiterParameters || value instanceof MixerDJFilterParameters || value instanceof MixerOTTParameters || value instanceof Effects) return readable({...value}, ancestors);
  if (value instanceof ScaleInterval) return scaleIntervalStateOf(value);
  if (value instanceof Song) {
    const {scale, metadata, ...fields} = value;
    return transferSongEncoding(value,readable({...fields, key: value.key.value, scales: value.scales.map(scaleStateOf)}, ancestors) as object);
  }
  if (value instanceof FX) return {command:value.command ?? 255,value:value.value};
  if (value instanceof TableRow) return {transpose:value.transpose,volume:value.volume,fx:[value.fx1,value.fx2,value.fx3].map(fx=>({command:fx.command??255,value:fx.value}))};
  if (value instanceof PhraseRow) return {note:value.note,instrument:value.instrument,volume:value.volume,fx:[value.fx1,value.fx2,value.fx3].map(fx=>({command:fx.command??255,value:fx.value}))};
  if (value instanceof Table || value instanceof Phrase) return {rows:value.rows.map(row=>readable(row,ancestors))};
  if (value instanceof DomainObject) return value;
  if (ancestors.has(value)) throw validationError('Constructor', 'an acyclic domain value');
  ancestors.add(value);
  try {
    if (Array.isArray(value)) return Array.prototype.map.call(value, (child: unknown) => readable(child, ancestors));
    return transferParameterEncoding(value, transferScaleEncoding(value, Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'raw' && key !== 'schemaVersion')
      .map(([key, child]) => [key, readable(child, ancestors)]))));
  } finally { ancestors.delete(value); }
}
function validateConstructor(name: string, values: unknown): void {
  let snapshot = readable(values);
  const instrumentInput = (value: unknown): unknown => value instanceof Instrument
    ? {...value, ...(value.table ? {table:readable(value.table)} : {}), ...('parameters' in value ? {parameters:readable(value.parameters)} : {})} : value;
  if (snapshot && typeof snapshot === 'object' && 'instruments' in snapshot && Array.isArray(snapshot.instruments))
    snapshot = {...snapshot, instruments: snapshot.instruments.map(instrumentInput)};
  else snapshot = instrumentInput(snapshot);
  validateStorageConstructor(name, snapshot);
}
// Validate the same detached values that construction consumes. Accessors on
// caller-owned records must not change a value between validation and copying.
function validated<T>(name: string, values: T): T {
  const snapshot = readable(values) as T;
  validateConstructor(name, snapshot);
  return snapshot;
}
// Private provenance for fresh constructor records created by readers/copy paths.
// No ambient flag: user callbacks cannot inherit permission to author unknown codes.
const preservedEnumInputs = new WeakSet<object>();
function preserveEnums<T extends object>(values: T): T { preservedEnumInputs.add(values); return values; }
function preservesEnums(values: unknown): boolean {
  return typeof values === 'object' && values !== null && preservedEnumInputs.has(values);
}
function requireKnownEnum(choice: EnumValue, path: string): void {
  if (!choice.known) throw validationError(path, `a known code in the applicable catalog; received ${choice.value}. Use the matching resolve method to select a supported option`);
}
/** Internal base; constructor inputs are complete readable values, not binary records. */
/** @internal */
export abstract class DomainObject {}
// Register only completed concrete construction, never prototype lookalikes.
// Keep the constructing class's prototype so Reflect.construct cannot use an
// unrelated newTarget to grant another class's private-state/copy privileges.
const domainInstancePrototypes = new WeakMap<object, object>();
function registerDomainInstance(value: object, prototype: object): void {
  domainInstancePrototypes.set(value, prototype);
}
function genuineDomainInstance(value: unknown): value is DomainObject {
  if (!value || typeof value !== 'object') return false;
  const prototype = domainInstancePrototypes.get(value);
  return prototype !== undefined && Object.prototype.isPrototypeOf.call(prototype, value);
}
function assertDomainInput(value: unknown, path: ValidationLocation): void {
  if (value instanceof DomainObject && !genuineDomainInstance(value))
    throw validationError(path, 'a genuine, fully constructed domain instance; use constructor options to create a new value');
}
function requireDomainInstance(value: unknown, prototype: object, path: ValidationLocation): void {
  if (!genuineDomainInstance(value) || !Object.prototype.isPrototypeOf.call(prototype, value))
    throw validationError(path, 'a genuine, fully constructed instance of the matching domain class');
}
function initialize(target: object, values: object) {
  const snapshot = immutableSnapshot(values);
  Object.defineProperties(target, Object.getOwnPropertyDescriptors(snapshot));
  Object.freeze(target);
}
function model<T extends object, N extends string>(convert: (value: Readable<T>) => object = value => value) {
  return class extends DomainObject {
    constructor(values: Readable<T>) {
      super();
      values = validated(new.target.name, values);
      initialize(this, convert(readable(values) as Readable<T>));
    }
  } as new(values: Readable<T>) => FixedCollections<Readable<T>, N extends keyof typeof collectionSizes ? (typeof collectionSizes)[N] : {}> & DomainObject;
}
type S = Readable<SongView>;
type I = Readable<ReturnType<typeof createInstrument>>;
type Active = Exclude<I, {type: 'none'}>;
type M = Active['modulators'][number];

const modulatorParameterKinds = new WeakMap<object, string>();
/** Numeric constructor overrides for {@link AHDEnvelopeParameters}. @category Modulators */
export interface AHDEnvelopeParametersOptions {
  /** Stored attack byte. */
  readonly attack?: number;
  /** Stored hold byte. */
  readonly hold?: number;
  /** Stored decay byte. */
  readonly decay?: number;
}
/** Editable AHDEnvelope parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class AHDEnvelopeParameters extends DomainObject {
  #values: Required<AHDEnvelopeParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - All stored parameters, or an existing parameter object.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: AHDEnvelopeParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: AHDEnvelopeParameters);
  constructor(values: AHDEnvelopeParametersOptions | AHDEnvelopeParameters = {}) {
    assertDomainInput(values, 'AHDEnvelopeParameters');
    super();
    const input = values instanceof AHDEnvelopeParameters ? {...values.#values} : authoringOptions(values, 'AHDEnvelopeParameters', ['attack', 'hold', 'decay']);
    this.#values = validated('AHDEnvelopeParameters', values instanceof AHDEnvelopeParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<AHDEnvelopeParametersOptions>>('modulator/6.0.1/ahd', ['parameters']))) as unknown as Required<AHDEnvelopeParametersOptions>;
    modulatorParameterKinds.set(this,'ahd_env');
    exposeAccessors(this, ['attack', 'hold', 'decay']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, AHDEnvelopeParameters.prototype);
  }
  #set(key: keyof AHDEnvelopeParametersOptions, value: number): void {
    if(typeof value !== 'number') throw validationError(`AHDEnvelopeParameters.${key}`, 'a numeric value');
    const next = {...this.#values, [key]: value};
    validateConstructor('AHDEnvelopeParameters', next);
    this.#values = next;
  }
  /** Stored attack byte; invalid assignments leave state unchanged. */
  get attack(): number { return this.#values.attack; }
  set attack(value: number) { this.#set('attack', value); }
  /** Stored hold byte; invalid assignments leave state unchanged. */
  get hold(): number { return this.#values.hold; }
  set hold(value: number) { this.#set('hold', value); }
  /** Stored decay byte; invalid assignments leave state unchanged. */
  get decay(): number { return this.#values.decay; }
  set decay(value: number) { this.#set('decay', value); }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): AHDEnvelopeParameters { requireDomainInstance(this, AHDEnvelopeParameters.prototype, validationAt('AHDEnvelopeParameters.clone')); return new AHDEnvelopeParameters(this); }
  /** @internal */
  [cloneDomain](): AHDEnvelopeParameters { return this.clone(); }
}
/** Numeric constructor overrides for {@link ADSREnvelopeParameters}. @category Modulators */
export interface ADSREnvelopeParametersOptions {
  /** Stored attack byte. */
  readonly attack?: number;
  /** Stored decay byte. */
  readonly decay?: number;
  /** Stored sustain byte. */
  readonly sustain?: number;
  /** Stored release byte. */
  readonly release?: number;
}
/** Editable ADSREnvelope parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class ADSREnvelopeParameters extends DomainObject {
  #values: Required<ADSREnvelopeParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - All stored parameters, or an existing parameter object.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: ADSREnvelopeParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: ADSREnvelopeParameters);
  constructor(values: ADSREnvelopeParametersOptions | ADSREnvelopeParameters = {}) {
    assertDomainInput(values, 'ADSREnvelopeParameters');
    super();
    const input = values instanceof ADSREnvelopeParameters ? {...values.#values} : authoringOptions(values, 'ADSREnvelopeParameters', ['attack', 'decay', 'sustain', 'release']);
    this.#values = validated('ADSREnvelopeParameters', values instanceof ADSREnvelopeParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<ADSREnvelopeParametersOptions>>('modulator/6.0.1/adsr', ['parameters']))) as unknown as Required<ADSREnvelopeParametersOptions>;
    modulatorParameterKinds.set(this,'adsr_env');
    exposeAccessors(this, ['attack', 'decay', 'sustain', 'release']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, ADSREnvelopeParameters.prototype);
  }
  #set(key: keyof ADSREnvelopeParametersOptions, value: number): void {
    if(typeof value !== 'number') throw validationError(`ADSREnvelopeParameters.${key}`, 'a numeric value');
    const next = {...this.#values, [key]: value};
    validateConstructor('ADSREnvelopeParameters', next);
    this.#values = next;
  }
  /** Stored attack byte; invalid assignments leave state unchanged. */
  get attack(): number { return this.#values.attack; }
  set attack(value: number) { this.#set('attack', value); }
  /** Stored decay byte; invalid assignments leave state unchanged. */
  get decay(): number { return this.#values.decay; }
  set decay(value: number) { this.#set('decay', value); }
  /** Stored sustain byte; invalid assignments leave state unchanged. */
  get sustain(): number { return this.#values.sustain; }
  set sustain(value: number) { this.#set('sustain', value); }
  /** Stored release byte; invalid assignments leave state unchanged. */
  get release(): number { return this.#values.release; }
  set release(value: number) { this.#set('release', value); }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): ADSREnvelopeParameters { requireDomainInstance(this, ADSREnvelopeParameters.prototype, validationAt('ADSREnvelopeParameters.clone')); return new ADSREnvelopeParameters(this.#values); }
  /** @internal */
  [cloneDomain](): ADSREnvelopeParameters { return this.clone(); }
}
/** Numeric constructor overrides for {@link DrumEnvelopeParameters}. @category Modulators */
export interface DrumEnvelopeParametersOptions {
  /** Stored peak byte. */
  readonly peak?: number;
  /** Stored body byte. */
  readonly body?: number;
  /** Stored decay byte. */
  readonly decay?: number;
}
/** Editable DrumEnvelope parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class DrumEnvelopeParameters extends DomainObject {
  #values: Required<DrumEnvelopeParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - All stored parameters, or an existing parameter object.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: DrumEnvelopeParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: DrumEnvelopeParameters);
  constructor(values: DrumEnvelopeParametersOptions | DrumEnvelopeParameters = {}) {
    assertDomainInput(values, 'DrumEnvelopeParameters');
    super();
    const input = values instanceof DrumEnvelopeParameters ? {...values.#values} : authoringOptions(values, 'DrumEnvelopeParameters', ['peak', 'body', 'decay']);
    this.#values = validated('DrumEnvelopeParameters', values instanceof DrumEnvelopeParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<DrumEnvelopeParametersOptions>>('modulator/6.0.1/drum', ['parameters']))) as unknown as Required<DrumEnvelopeParametersOptions>;
    modulatorParameterKinds.set(this,'drum_env');
    exposeAccessors(this, ['peak', 'body', 'decay']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, DrumEnvelopeParameters.prototype);
  }
  #set(key: keyof DrumEnvelopeParametersOptions, value: number): void {
    if(typeof value !== 'number') throw validationError(`DrumEnvelopeParameters.${key}`, 'a numeric value');
    const next = {...this.#values, [key]: value};
    validateConstructor('DrumEnvelopeParameters', next);
    this.#values = next;
  }
  /** Stored peak byte; invalid assignments leave state unchanged. */
  get peak(): number { return this.#values.peak; }
  set peak(value: number) { this.#set('peak', value); }
  /** Stored body byte; invalid assignments leave state unchanged. */
  get body(): number { return this.#values.body; }
  set body(value: number) { this.#set('body', value); }
  /** Stored decay byte; invalid assignments leave state unchanged. */
  get decay(): number { return this.#values.decay; }
  set decay(value: number) { this.#set('decay', value); }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): DrumEnvelopeParameters { requireDomainInstance(this, DrumEnvelopeParameters.prototype, validationAt('DrumEnvelopeParameters.clone')); return new DrumEnvelopeParameters(this); }
  /** @internal */
  [cloneDomain](): DrumEnvelopeParameters { return this.clone(); }
}
/** Numeric constructor overrides for {@link LFOParameters}. @category Modulators */
export interface LFOParametersOptions {
  /** Stored oscillator byte. */
  readonly oscillator?: number;
  /** Stored trigger byte. */
  readonly trigger?: number;
  /** Stored frequency byte. */
  readonly frequency?: number;
}
/** Editable LFO parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class LFOParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveTrigger(input: number | string): EnumValue<typeof catalogs.modulation_6_0_1_lfo_trigger> {
    return resolveEnum(catalogs.modulation_6_0_1_lfo_trigger, input, validationAt('LFOParameters.resolveTrigger'));
  }
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveOscillator(input: number | string): EnumValue<typeof catalogs.modulation_6_0_1_lfo_oscillator> {
    return resolveEnum(catalogs.modulation_6_0_1_lfo_oscillator, input, validationAt('LFOParameters.resolveOscillator'));
  }
  #values: Required<LFOParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - Complete numeric parameters with known enum codes, or an existing instance to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: LFOParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: LFOParameters);
  constructor(values: LFOParametersOptions | LFOParameters = {}) {
    assertDomainInput(values, 'LFOParameters');
    super();
    const input = values instanceof LFOParameters ? {...values.#values} : authoringOptions(values, 'LFOParameters', ['oscillator', 'trigger', 'frequency']);
    this.#values = validated('LFOParameters', values instanceof LFOParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<LFOParametersOptions>>('modulator/6.0.1/lfo', ['parameters']))) as unknown as Required<LFOParametersOptions>;
    if (!(values instanceof LFOParameters) && !preservesEnums(values)) {
      requireKnownEnum(atValidationPath('LFOParameters.oscillator', () => LFOParameters.resolveOscillator(this.#values.oscillator)), 'LFOParameters.oscillator');
      requireKnownEnum(atValidationPath('LFOParameters.trigger', () => LFOParameters.resolveTrigger(this.#values.trigger)), 'LFOParameters.trigger');
    }
    modulatorParameterKinds.set(this,'lfo');
    exposeAccessors(this, ['oscillator', 'trigger', 'frequency']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, LFOParameters.prototype);
  }
  #set(key: keyof LFOParametersOptions, value: number): void {
    if(typeof value !== 'number') throw validationError(`LFOParameters.${key}`, 'a numeric value');
    const next = {...this.#values, [key]: value};
    validateConstructor('LFOParameters', next);
    this.#values = next;
  }
  /** Immutable named oscillator; assign only a known catalog code. Unknown file codes survive reading and copying. */
  get oscillator(): EnumValue<typeof catalogs.modulation_6_0_1_lfo_oscillator> { return enumValue(catalogs.modulation_6_0_1_lfo_oscillator, this.#values.oscillator); }
  set oscillator(value: number) { requireKnownEnum(atValidationPath('LFOParameters.oscillator', () => LFOParameters.resolveOscillator(value)), 'LFOParameters.oscillator'); this.#set('oscillator', value); }
  /** Immutable named trigger; assign only a known catalog code. Unknown file codes survive reading and copying. */
  get trigger(): EnumValue<typeof catalogs.modulation_6_0_1_lfo_trigger> { return enumValue(catalogs.modulation_6_0_1_lfo_trigger, this.#values.trigger); }
  set trigger(value: number) { requireKnownEnum(atValidationPath('LFOParameters.trigger', () => LFOParameters.resolveTrigger(value)), 'LFOParameters.trigger'); this.#set('trigger', value); }
  /** Stored frequency byte; invalid assignments leave state unchanged. */
  get frequency(): number { return this.#values.frequency; }
  set frequency(value: number) { this.#set('frequency', value); }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): LFOParameters { requireDomainInstance(this, LFOParameters.prototype, validationAt('LFOParameters.clone')); return new LFOParameters(this); }
  /** @internal */
  [cloneDomain](): LFOParameters { return this.clone(); }
}
/** Numeric constructor overrides for {@link TriggerEnvelopeParameters}. @category Modulators */
export interface TriggerEnvelopeParametersOptions {
  /** Stored attack byte. */
  readonly attack?: number;
  /** Stored hold byte. */
  readonly hold?: number;
  /** Stored decay byte. */
  readonly decay?: number;
  /** Source code or null for unset; FF normalizes to null. Instrument 00 remains a valid source. */
  readonly source?: number | null;
}
/** Editable TriggerEnvelope parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class TriggerEnvelopeParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Null, integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns A named value or null for unset; unknown non-sentinel numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveSource(input: number | string | null): EnumValue<typeof catalogs.modulation_6_0_1_trigger_source> | null {
    return resolveNullableEnum(catalogs.modulation_6_0_1_trigger_source, input, 255, validationAt('TriggerEnvelopeParameters.resolveSource'));
  }
  #values: Required<TriggerEnvelopeParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - Complete numeric parameters with known enum codes, or an existing instance to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: TriggerEnvelopeParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: TriggerEnvelopeParameters);
  constructor(values: TriggerEnvelopeParametersOptions | TriggerEnvelopeParameters = {}) {
    assertDomainInput(values, 'TriggerEnvelopeParameters');
    super();
    const input = values instanceof TriggerEnvelopeParameters ? {...values.#values} : authoringOptions(values, 'TriggerEnvelopeParameters', ['attack', 'hold', 'decay', 'source']);
    this.#values = validated('TriggerEnvelopeParameters', values instanceof TriggerEnvelopeParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<TriggerEnvelopeParametersOptions>>('modulator/6.0.1/trigger', ['parameters']))) as unknown as Required<TriggerEnvelopeParametersOptions>;
    if (this.#values.source === 255) this.#values = {...this.#values, source: null};

    if (!(values instanceof TriggerEnvelopeParameters) && !preservesEnums(values)) {
      if (this.#values.source !== null) { const choice=atValidationPath('TriggerEnvelopeParameters.source', () => TriggerEnvelopeParameters.resolveSource(this.#values.source)); if(choice) requireKnownEnum(choice, 'TriggerEnvelopeParameters.source'); }
    }
    modulatorParameterKinds.set(this,'trig_env');
    exposeAccessors(this, ['attack', 'hold', 'decay', 'source']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, TriggerEnvelopeParameters.prototype);
  }
  #set(key: keyof TriggerEnvelopeParametersOptions, value: number | null): void {
    if(typeof value !== 'number' && !(key==='source' && value===null)) throw validationError(`TriggerEnvelopeParameters.${key}`, 'a numeric value or null for source');
    const next = {...this.#values, [key]: value};
    validateConstructor('TriggerEnvelopeParameters', next);
    this.#values = next;
  }
  /** Stored attack byte; invalid assignments leave state unchanged. */
  get attack(): number { return this.#values.attack; }
  set attack(value: number) { this.#set('attack', value); }
  /** Stored hold byte; invalid assignments leave state unchanged. */
  get hold(): number { return this.#values.hold; }
  set hold(value: number) { this.#set('hold', value); }
  /** Stored decay byte; invalid assignments leave state unchanged. */
  get decay(): number { return this.#values.decay; }
  set decay(value: number) { this.#set('decay', value); }
  /** Immutable named value or null for unset. Assign a known numeric code or null; the stored unset code normalizes to null. Unknown non-sentinel file codes survive reading/copying. */
  get source(): EnumValue<typeof catalogs.modulation_6_0_1_trigger_source> | null { return this.#values.source === null ? null : enumValue(catalogs.modulation_6_0_1_trigger_source, this.#values.source); }
  set source(value: number | null) {
    if (value !== null && typeof value !== 'number') throw validationError('TriggerEnvelopeParameters.source', 'a known numeric code or null for unset');
    const choice=atValidationPath('TriggerEnvelopeParameters.source', () => TriggerEnvelopeParameters.resolveSource(value));
    if (choice) requireKnownEnum(choice, 'TriggerEnvelopeParameters.source'); this.#set('source', choice?.value ?? null);
  }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): TriggerEnvelopeParameters { requireDomainInstance(this, TriggerEnvelopeParameters.prototype, validationAt('TriggerEnvelopeParameters.clone')); return new TriggerEnvelopeParameters(this); }
  /** @internal */
  [cloneDomain](): TriggerEnvelopeParameters { return this.clone(); }
}
/** Numeric constructor overrides for {@link TrackingParameters}. @category Modulators */
export interface TrackingParametersOptions {
  /** Stored source byte. */
  readonly source?: number;
  /** LOW: integer 0–127 when authored. */
  readonly lowestValue?: number;
  /** HIGH: integer 0–127 when authored. */
  readonly highestValue?: number;
}
function requireTrackingEndpoint(value: unknown, field: 'lowestValue' | 'highestValue'): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 127)
    throw validationError(`TrackingParameters.${field}`, 'an integer from 0 through 127');
}
/** Editable Tracking parameters with atomic schema-backed validation.
 * @category Modulators
 */
export class TrackingParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveSource(input: number | string): EnumValue<typeof catalogs.modulation_6_0_1_tracking_source> {
    return resolveEnum(catalogs.modulation_6_0_1_tracking_source, input, validationAt('TrackingParameters.resolveSource'));
  }
  #values: Required<TrackingParametersOptions>;
  /** Copy complete numeric values into independent state.
   * @param values - Complete numeric parameters with known enum codes, or an existing instance to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or undeclared fields.
   */
  constructor(values?: TrackingParametersOptions);
  /** Independently copy an existing parameter object. */
  constructor(values: TrackingParameters);
  constructor(values: TrackingParametersOptions | TrackingParameters = {}) {
    assertDomainInput(values, 'TrackingParameters');
    super();
    const input = values instanceof TrackingParameters ? {...values.#values} : authoringOptions(values, 'TrackingParameters', ['source', 'lowestValue', 'highestValue']);
    this.#values = validated('TrackingParameters', values instanceof TrackingParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<TrackingParametersOptions>>('modulator/6.0.1/tracking', ['parameters']))) as unknown as Required<TrackingParametersOptions>;
    if (!(values instanceof TrackingParameters) && !preservesEnums(values)) {
      requireTrackingEndpoint(this.#values.lowestValue, 'lowestValue');
      requireTrackingEndpoint(this.#values.highestValue, 'highestValue');
      requireKnownEnum(atValidationPath('TrackingParameters.source', () => TrackingParameters.resolveSource(this.#values.source)), 'TrackingParameters.source');
    }
    modulatorParameterKinds.set(this,'tracking');
    exposeAccessors(this, ['source', 'lowestValue', 'highestValue']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, TrackingParameters.prototype);
  }
  #set(key: keyof TrackingParametersOptions, value: number): void {
    if(typeof value !== 'number') throw validationError(`TrackingParameters.${key}`, 'a numeric value');
    const next = {...this.#values, [key]: value};
    validateConstructor('TrackingParameters', next);
    this.#values = next;
  }
  /** Immutable named source; assign only a known catalog code. Unknown file codes survive reading and copying. */
  get source(): EnumValue<typeof catalogs.modulation_6_0_1_tracking_source> { return enumValue(catalogs.modulation_6_0_1_tracking_source, this.#values.source); }
  set source(value: number) { requireKnownEnum(atValidationPath('TrackingParameters.source', () => TrackingParameters.resolveSource(value)), 'TrackingParameters.source'); this.#set('source', value); }
  /** LOW: author integer 0–127. Invalid assignments leave state unchanged; reads and copies preserve stored outliers. */
  get lowestValue(): number { return this.#values.lowestValue; }
  set lowestValue(value: number) { requireTrackingEndpoint(value, 'lowestValue'); this.#set('lowestValue', value); }
  /** HIGH: author integer 0–127. Invalid assignments leave state unchanged; reads and copies preserve stored outliers. */
  get highestValue(): number { return this.#values.highestValue; }
  set highestValue(value: number) { requireTrackingEndpoint(value, 'highestValue'); this.#set('highestValue', value); }
  /** Return an independent parameter copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): TrackingParameters { requireDomainInstance(this, TrackingParameters.prototype, validationAt('TrackingParameters.clone')); return new TrackingParameters(this); }
  /** @internal */
  [cloneDomain](): TrackingParameters { return this.clone(); }
}
function modulatorAuthoringDefaults(values: object,name:string,role:string): {destination:number;amount:number;parameters:unknown} {
  if(preservesEnums(values))return values as {destination:number;amount:number;parameters:unknown};
  const {type:ignoredType,...defaults}=canonicalDefaults<any>(`modulator/6.0.1/${role}`);
  const input=completeDefaults(authoringOptions(values,name,['destination','amount','parameters']),defaults);
  input.parameters=transferParameterEncoding(input.parameters,completeDefaults(authoringOptions(input.parameters,name+'.parameters',Object.keys(defaults.parameters)),defaults.parameters));
  return input;
}
/** Editable common modulator controls with immutable owning-instrument context.
 * @category Modulators
 * @remarks Destination labels always use the owner's catalog. Clones retain context
 * without sharing mutable controls. Replace slots through the owning instrument.
 */
export abstract class Modulator extends DomainObject {
  /** Fixed modulation type, determined by the concrete class. */
  declare readonly type: M['type'];
  #instrument: Instrument;
  #values: {destination: number; amount: number; parameters: unknown};
  protected constructor(values: {destination: number; amount: number; parameters: unknown}, instrument: Instrument) {
    assertDomainInput(values, 'Modulator');
    super();
    if (!(instrument instanceof Instrument) || !instrumentStates.has(instrument) || instrumentState(instrument).type === 'none')
      throw validationError('Modulator.instrument', 'an actual active Instrument instance');
    this.#instrument = instrument;
    const input = preservesEnums(values) ? values : authoringOptions(values, new.target.name, ['destination', 'amount', 'parameters']);
    // Fresh modulator options must not inherit the storage validator's extra-field exceptions.
    if (!preservesEnums(values)) {
      const parameters = input.parameters;
      if (!parameters || typeof parameters !== 'object' || Array.isArray(parameters))
        throw validationError(new.target.name + '.parameters', 'a parameter options object');
      // Retain every own key for strict checking and read caller accessors only once.
      input.parameters = transferParameterEncoding(parameters,Object.fromEntries(Reflect.ownKeys(parameters).map(key => [key, Reflect.get(parameters, key)])));
      validateStorageConstructor(new.target.name, input, false);
    }
    this.#values = validated(new.target.name, input) as {destination: number; amount: number; parameters: unknown};
    if (preservesEnums(values)) this.#values.parameters = preserveEnums(this.#values.parameters as object);
    else requireKnownEnum(atValidationPath(new.target.name + '.destination', () => this.resolveDestination(this.#values.destination)), new.target.name + '.destination');
    exposeAccessors(this, ['destination','amount']);
  }
  /** Resolve a destination using the actual owning instrument, without changing this modulator.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns The same immutable named-value shape as destination.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  resolveDestination(input: number | string): M['destination'] {
    return resolveEnum(modulationDestinations[instrumentState(this.#instrument).type as InstrumentTypeWithModulators], input, validationAt('Modulator.resolveDestination'), 15) as M['destination'];
  }
  /** Actual owner providing destination context; cloning does not install a slot. */
  get instrument(): Instrument { return this.#instrument; }
  protected checkType(type: M['type']): void { withType(this.#values, type); }
  protected parameterInput(): unknown { return this.#values.parameters; }
  #set(key: 'destination' | 'amount', value: number): void {
    if(typeof value!=='number')throw validationError(this.constructor.name+'.'+key,'an integer numeric control');
    const next = {...this.#values, [key]: value};
    validateConstructor(this.constructor.name, next);
    this.#values = next;
  }
  /** Immutable owner-specific named destination. Assign a known code from the owning instrument catalog.
   * @remarks Unrecognized file destinations survive reading and cloning; new assignments must be recognized.
   */
  get destination(): M['destination'] { return enumValue(modulationDestinations[instrumentState(this.#instrument).type as InstrumentTypeWithModulators], this.#values.destination) as M['destination']; }
  set destination(value: number) { requireKnownEnum(atValidationPath(this.constructor.name + '.destination', () => this.resolveDestination(value)), this.constructor.name + '.destination'); this.#set('destination', value); }
  /** Stored modulation amount byte. */
  get amount(): number { return this.#values.amount; }
  set amount(value: number) { this.#set('amount', value); }
  /** Independently copy common controls and parameters, retaining destination context.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): this { requireDomainInstance(this, Modulator.prototype, validationAt('Modulator.clone')); return modulator(this as unknown as M, this.#instrument) as unknown as this; }
  /** @internal */
  [cloneDomain](): this { return this.clone(); }
}
/** Numeric constructor overrides for {@link AHDEnvelope}. @category Modulators */
export interface AHDEnvelopeOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: AHDEnvelopeParametersOptions;
}
/** Editable AHDEnvelope modulator. @category Modulators */
export class AHDEnvelope extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'ahd_env';
  #parameters: AHDEnvelopeParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): AHDEnvelopeParameters { return this.#parameters; }
  set parameters(value: AHDEnvelopeParameters) {
    if(modulatorParameterKinds.get(value)!=='ahd_env') throw validationError('AHDEnvelope.parameters','a AHDEnvelopeParameters instance');
    const next=new AHDEnvelopeParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: AHDEnvelopeOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'AHDEnvelope');
    super(modulatorAuthoringDefaults(values,'AHDEnvelope','ahd'), instrument);
    this.checkType('ahd_env');
    this.#parameters=new AHDEnvelopeParameters(this.parameterInput() as AHDEnvelopeParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'ahd_env'});
    registerDomainInstance(this, AHDEnvelope.prototype);
  }
}
/** Numeric constructor overrides for {@link ADSREnvelope}. @category Modulators */
export interface ADSREnvelopeOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: ADSREnvelopeParametersOptions;
}
/** Editable ADSREnvelope modulator. @category Modulators */
export class ADSREnvelope extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'adsr_env';
  #parameters: ADSREnvelopeParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): ADSREnvelopeParameters { return this.#parameters; }
  set parameters(value: ADSREnvelopeParameters) {
    if(modulatorParameterKinds.get(value)!=='adsr_env') throw validationError('ADSREnvelope.parameters','a ADSREnvelopeParameters instance');
    const next=new ADSREnvelopeParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: ADSREnvelopeOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'ADSREnvelope');
    super(modulatorAuthoringDefaults(values,'ADSREnvelope','adsr'), instrument);
    this.checkType('adsr_env');
    this.#parameters=new ADSREnvelopeParameters(this.parameterInput() as ADSREnvelopeParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'adsr_env'});
    registerDomainInstance(this, ADSREnvelope.prototype);
  }
}
/** Numeric constructor overrides for {@link DrumEnvelope}. @category Modulators */
export interface DrumEnvelopeOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: DrumEnvelopeParametersOptions;
}
/** Editable DrumEnvelope modulator. @category Modulators */
export class DrumEnvelope extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'drum_env';
  #parameters: DrumEnvelopeParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): DrumEnvelopeParameters { return this.#parameters; }
  set parameters(value: DrumEnvelopeParameters) {
    if(modulatorParameterKinds.get(value)!=='drum_env') throw validationError('DrumEnvelope.parameters','a DrumEnvelopeParameters instance');
    const next=new DrumEnvelopeParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: DrumEnvelopeOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'DrumEnvelope');
    super(modulatorAuthoringDefaults(values,'DrumEnvelope','drum'), instrument);
    this.checkType('drum_env');
    this.#parameters=new DrumEnvelopeParameters(this.parameterInput() as DrumEnvelopeParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'drum_env'});
    registerDomainInstance(this, DrumEnvelope.prototype);
  }
}
/** Numeric constructor overrides for {@link LFO}. @category Modulators */
export interface LFOOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: LFOParametersOptions;
}
/** Editable LFO modulator. @category Modulators */
export class LFO extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'lfo';
  #parameters: LFOParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): LFOParameters { return this.#parameters; }
  set parameters(value: LFOParameters) {
    if(modulatorParameterKinds.get(value)!=='lfo') throw validationError('LFO.parameters','a LFOParameters instance');
    const next=new LFOParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: LFOOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'LFO');
    super(modulatorAuthoringDefaults(values,'LFO','lfo'), instrument);
    this.checkType('lfo');
    this.#parameters=new LFOParameters(this.parameterInput() as LFOParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'lfo'});
    registerDomainInstance(this, LFO.prototype);
  }
}
/** Numeric constructor overrides for {@link TriggerEnvelope}. @category Modulators */
export interface TriggerEnvelopeOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: TriggerEnvelopeParametersOptions;
}
/** Editable TriggerEnvelope modulator. @category Modulators */
export class TriggerEnvelope extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'trig_env';
  #parameters: TriggerEnvelopeParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): TriggerEnvelopeParameters { return this.#parameters; }
  set parameters(value: TriggerEnvelopeParameters) {
    if(modulatorParameterKinds.get(value)!=='trig_env') throw validationError('TriggerEnvelope.parameters','a TriggerEnvelopeParameters instance');
    const next=new TriggerEnvelopeParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: TriggerEnvelopeOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'TriggerEnvelope');
    super(modulatorAuthoringDefaults(values,'TriggerEnvelope','trigger'), instrument);
    this.checkType('trig_env');
    this.#parameters=new TriggerEnvelopeParameters(this.parameterInput() as TriggerEnvelopeParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'trig_env'});
    registerDomainInstance(this, TriggerEnvelope.prototype);
  }
}
/** Numeric constructor overrides for {@link Tracking}. @category Modulators */
export interface TrackingOptions {
  /** Stored destination nibble (0–15), interpreted in the owning instrument's context. */
  readonly destination?: number;
  /** Stored modulation amount byte. */
  readonly amount?: number;
  /** Type-specific parameter overrides; omitted controls use canonical M8 defaults. */
  readonly parameters?: TrackingParametersOptions;
}
/** Editable Tracking modulator. @category Modulators */
export class Tracking extends Modulator {
  /** Fixed modulation type. */
  declare readonly type: 'tracking';
  #parameters: TrackingParameters;
  /** Owned parameters. Assignment copies the matching parameter class independently,
   * preserving stored values and this modulator's owner, type, destination and amount.
   * @throws {@link M8ValidationError} for invalid or wrong-type assignments.
   */
  get parameters(): TrackingParameters { return this.#parameters; }
  set parameters(value: TrackingParameters) {
    if(modulatorParameterKinds.get(value)!=='tracking') throw validationError('Tracking.parameters','a TrackingParameters instance');
    const next=new TrackingParameters(value);
    this.#parameters=next;
  }
  /** Construct from optional control overrides and a required owning instrument.
   * @param values - Numeric destination and amount plus type-specific parameter options. Undeclared fields and storage metadata are rejected, including within parameters.
   * @param instrument - Actual owning instrument; prefer its setModulator method.
   * @throws {@link M8ValidationError} for invalid controls, parameters or context.
   */
  constructor(values: TrackingOptions = {}, instrument: Instrument) {
    assertDomainInput(values, 'Tracking');
    super(modulatorAuthoringDefaults(values,'Tracking','tracking'), instrument);
    this.checkType('tracking');
    this.#parameters=new TrackingParameters(this.parameterInput() as TrackingParametersOptions);
    exposeAccessors(this,['parameters']);
    initialize(this, {type: 'tracking'});
    registerDomainInstance(this, Tracking.prototype);
  }
}
/** Union of supported public domain variants. @category Modulators */
export type AnyModulator = AHDEnvelope | ADSREnvelope | DrumEnvelope | LFO | TriggerEnvelope | Tracking;
function modulator(value: M, instrument: Instrument, preserve = value instanceof Modulator): AnyModulator {
  const input = <T extends {parameters: object}>(record: T): T => { transferParameterEncoding(value.parameters,record.parameters); return preserve ? preserveEnums(record) : record; };
  const common = {destination: value.destination.value, amount: value.amount};
  switch (value.type) {
    case 'ahd_env': return new AHDEnvelope(input({...common, parameters: {attack: value.parameters.attack, hold: value.parameters.hold, decay: value.parameters.decay}}), instrument);
    case 'adsr_env': return new ADSREnvelope(input({...common, parameters: {attack: value.parameters.attack, decay: value.parameters.decay, sustain: value.parameters.sustain, release: value.parameters.release}}), instrument);
    case 'drum_env': return new DrumEnvelope(input({...common, parameters: {peak: value.parameters.peak, body: value.parameters.body, decay: value.parameters.decay}}), instrument);
    case 'lfo': return new LFO(input({...common, parameters: {oscillator: value.parameters.oscillator.value, trigger: value.parameters.trigger.value, frequency: value.parameters.frequency}}), instrument);
    case 'trig_env': return new TriggerEnvelope(input({...common, parameters: {attack: value.parameters.attack, hold: value.parameters.hold, decay: value.parameters.decay, source: value.parameters.source?.value ?? null}}), instrument);
    case 'tracking': return new Tracking(input({...common, parameters: {source: value.parameters.source.value, lowestValue: value.parameters.lowestValue, highestValue: value.parameters.highestValue}}), instrument);
  }
}
/** Four fixed, owned modulator slots shared by active instrument types.
 * @category Modulators
 * @remarks Members are editable. Replace slots through the owning Instrument's
 * setModulator method; the collection cannot be resized or assigned into.
 */
export type ModulatorSlots = FixedTuple<AnyModulator, (typeof collectionSizes)['Sampler']['modulators']>;
/** Optional Table inputs; omitted rows use the canonical M8 defaults.
 * @category Sequencing
 */
export interface TableOptions {
  /** Exactly sixteen present rows when supplied; omission creates independent default rows. */
  readonly rows?: readonly (TableRowOptions | TableRow)[];
}
/** Optional row inputs; undefined uses the canonical M8 default.
 * @category Sequencing
 */
export interface TableRowOptions {
  /** Note offset, 0–255; unlike a Phrase note, it cannot be unset. */
  readonly transpose?: number;
  /** Volume, 0–127, or null for unset. */
  readonly volume?: number | null;
  /** First FX slot, independently copied. */
  readonly fx1?: FXOptions | FX;
  /** Second FX slot, independently copied. */
  readonly fx2?: FXOptions | FX;
  /** Third FX slot, independently copied. */
  readonly fx3?: FXOptions | FX;
}
/** @internal */
export type TableState = Active['table'] | S['tables'][number];
/** @internal */
export type TableRowState = Active['table']['rows'][number] | S['tables'][number]['rows'][number];
/** Optional Phrase row inputs; omitted controls use canonical M8 defaults.
 * @category Sequencing
 */
export interface PhraseRowOptions {
  /** Known note choice: C-1 through G-B (00–7F), note-off (80), or null for unset. Numeric FF normalizes to null. */
  readonly note?: number | null;
  /** Instrument index; null denotes an unset cell. */
  readonly instrument?: number | null;
  /** Volume from 0 through 127; null denotes an unset cell. */
  readonly volume?: number | null;
  /** First FX slot, independently copied. */
  readonly fx1?: FXOptions | FX;
  /** Second FX slot, independently copied. */
  readonly fx2?: FXOptions | FX;
  /** Third FX slot, independently copied. */
  readonly fx3?: FXOptions | FX;
}
/** Present Phrase note choice, including note-off; unset getters/resolvers return null.
 * @category Sequencing
 */
export type PhraseNote = EnumValue<typeof catalogs.sequencing_6_5_0_note>;
/** Optional Phrase inputs; omitted rows create sixteen independent defaults.
 * @category Sequencing
 */
export interface PhraseOptions {
  /** Exactly sixteen present rows when supplied, copied into a fixed collection. */
  readonly rows?: readonly (PhraseRowOptions | PhraseRow)[];
}
/** Numeric command and argument bytes for an FX.
 * @category Sequencing
 */
export interface FXOptions {
  /** Command byte or null for unset; defaults to null. FF normalizes to null. Use resolveCommand(...)?.value ?? null or setCommand for named selection. */
  readonly command?: number | null;
  /** Stored argument byte; defaults to zero. */
  readonly value?: number;
}
/** Editable command and argument bytes, independent of command-name resolution.
 * @remarks Every integer byte 0–255 is valid storage, including unresolved and unrecognized
 * commands. Losing instrument context never clears or rewrites either byte. This does not
 * assert that a command is selectable in the M8 UI or predict playback behavior.
 * @category Sequencing
 */
export class FX extends DomainObject {
  #command: number;
  #value: number;
  /** Copy numeric command and argument bytes.
   * @param values - Optional command and argument overrides; defaults to unset and zero.
   * @throws {@link M8ValidationError} for invalid bytes.
   */
  constructor(values: FXOptions = {}) {
    assertDomainInput(values, 'FX');
    super();
    const input = authoringOptions(values,'FX',['command','value']);
    const defaults = input.command === undefined || input.value === undefined ? tableDefaultData().rows[0]!.fx1 : undefined;
    const fields = validated('FX', {command: input.command === undefined ? defaults!.command : input.command,
      value: input.value === undefined ? defaults!.value : input.value}) as {command: number|null; value: number};
    this.#command = fields.command ?? 255;
    this.#value = fields.value;
    exposeAccessors(this, ['command','value']); Object.freeze(this);
    registerDomainInstance(this, FX.prototype);
  }
  /** Command byte or null for unset. FF normalizes to null; other bytes validate storage only. Use setCommand for named selection. */
  get command(): number | null { return this.#command === 255 ? null : this.#command; }
  set command(value: number | null) {
    if (value === null) { this.#command = 255; return; }
    if (typeof value !== 'number') throw validationError('FX.command', 'an integer byte from 0 through 255');
    validateConstructor('FX', {command: value, value: this.#value}); this.#command = value;
  }
  /** Numeric argument byte; invalid edits leave the previous value unchanged. */
  get value(): number { return this.#value; }
  set value(value: number) { if(typeof value !== 'number') throw validationError('FX.value','an integer byte from 0 through 255'); validateConstructor('FX', {command: this.command, value}); this.#value = value; }
  /** Display only this command's name using optional context for this call.
   * @param instrument - Actual active Instrument; its type and current modulator slots supply context.
   * @returns A command label such as PLY or AT1, or --- for unset/unavailable names.
   * @throws {@link M8ValidationError} for an invalid instrument, including null or a type string.
   * @remarks Never retains an owner, caches a label or changes either byte. Format the numeric
   * argument separately with display.hex(fx.value). Unknown-code dashes are an API fallback.
   */
  commandDisplay(instrument?: Instrument): string {
    checkTableOwner(instrument, validationAt('FX.commandDisplay', 'instrument'));
    const result = resolveFXCommand(this.command, instrument);
    return result.status === 'resolved' ? result.command.label : '---';
  }
  /** Find a command by canonical ID or exact M8 label, without editing an FX.
   * @param name - Case-sensitive canonical ID (such as play) or M8 label (such as PLY); no trimming or aliases.
   * @param instrument - Optional active Instrument, required for instrument/modulator-specific names.
   * @returns An immutable named command, or null for unset (null, unset ID or exact unset label).
   * @throws {@link M8ValidationError} for invalid input, missing context, or an unknown/ambiguous name.
   * @remarks Searches only the applicable catalogs. Instrument type alone cannot identify
   * modulator commands; current slot types are read from the supplied Instrument.
   */
  static resolveCommand(name: string | null, instrument?: Instrument): FXCommand | null;
  /** Resolve a numeric command byte; missing context or unknown codes remain unnamed.
   * @param value - Integer byte (0–255); no clamping.
   * @param instrument - Optional active Instrument supplying type and current modulator slots.
   * @throws {@link M8ValidationError} for invalid numeric input or instrument context.
   */
  static resolveCommand(value: number, instrument?: Instrument): FXCommandValue | null;
  /** Resolve either a numeric byte or an exact command name. */
  static resolveCommand(input: number | string | null, instrument?: Instrument): FXCommandValue | null;
  static resolveCommand(input: number | string | null, instrument?: Instrument): FXCommandValue | null {
    if (input === null) { checkTableOwner(instrument, validationAt('FX.resolveCommand', 'instrument')); return null; }
    if (typeof input === 'number') {
      try { validateConstructor('FX', {command: input, value: 0}); }
      catch (error) {
        if (error instanceof M8ValidationError)
          throw validationError(validationAt('FX.resolveCommand'), error.expected, {cause: error});
        throw error;
      }
      checkTableOwner(instrument, validationAt('FX.resolveCommand', 'instrument'));
      if (input === 255) return null;
      const result = resolveFXCommand(input, instrument);
      return result.status === 'resolved' ? result.command : unknownEnum(input);
    }
    return resolveNamedFX(input, instrument, validationAt('FX.resolveCommand'));
  }
  /** Select a named command atomically, preserving the argument byte.
   * @param name - Case-sensitive canonical ID or exact M8 label, or null to clear.
   * @param instrument - Optional active Instrument context for this call only.
   * @throws {@link M8ValidationError} if the name is invalid, unknown, ambiguous or needs missing context.
   * @remarks Uses the same lookup as FX.resolveCommand. Failure leaves both bytes unchanged.
   * Successful selection stores only the command byte, not the context. Later context loss
   * never clears the command. This validates name selection, not playback execution or argument semantics.
   */
  setCommand(name: string | null, instrument?: Instrument): void {
    const command = resolveNamedFX(name, instrument, validationAt('FX.setCommand'));
    this.command = command?.value ?? null;
  }
  /** Independent copy of both bytes, with no instrument context attached.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): FX { requireDomainInstance(this, FX.prototype, validationAt('FX.clone')); return new FX({command:this.command, value:this.value}); }
  /** @internal */
  [cloneDomain](): FX { return this.clone(); }
}
/** A recognized command byte, canonical ID and exact M8 label from the applicable catalog.
 * @category Sequencing
 */
export type FXCommand = Extract<FXCommandValue, {known:true}>;
/** Result of command-name resolution, not stored-data validation or execution validation.
 * @remarks unset identifies an empty command; resolved identifies a present catalog entry.
 * requires_instrument means name resolution lacks instrument context; unrecognized means
 * the applicable catalog does not identify the code. Neither makes the stored byte invalid.
 * Resolution never mutates FX bytes or reuses a prior result after context changes.
 * @category Sequencing
 */
export type FXCommandResolution =
  | {readonly status: 'unset'}
  | {readonly status: 'resolved'; readonly command: FXCommand}
  | {readonly status: 'requires_instrument'; readonly value: number}
  | {readonly status: 'unrecognized'; readonly value: number};
function requireSequencerVolume(value: unknown, path: string): void {
  if (value !== null && (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 127))
    throw validationError(path, 'an integer from 0 through 127, or null for unset');
}
/** Named FX slot in Phrase and Table rows. @category Sequencing */
export type FXSlot = 'fx1' | 'fx2' | 'fx3';
function rowFXInput(values: Record<string, unknown>, context: string): {fx: unknown[]} {
  return {fx:['fx1','fx2','fx3'].map(key=>{const fx=atValidationPath(validationAt(context,key), () => {if(values[key] === undefined) throw validationError('FX','a present FX options object'); return new FX(values[key] as FXOptions);});return {command:fx.command??255,value:fx.value};})};
}
function copyRowFX(value: FX, path: string): FX {
  if (!(value instanceof FX)) throw validationError(path, 'an FX instance');
  return atValidationPath(path, () => FX.prototype.clone.call(value));
}
/** Editable transpose and volume with three fixed FX objects.
 * @category Sequencing
 */
export class TableRow extends DomainObject {
  #fx: FixedTuple<FX, typeof collectionSizes.TableRow.fx>;
  #transpose: number;
  #volume: number | null;
  /** Complete omitted row controls from M8 defaults and independently copy its FX.
   * @param values - Transpose, nullable volume, and exactly three FX slots.
   * @throws {@link M8ValidationError} for invalid controls or collection size.
   * @remarks Independently copy a row, preserving stored values.
   */
  constructor(values?: TableRowOptions);
  /** Independently copy a row, preserving stored values. */
  constructor(values: TableRow);
  constructor(values: TableRowOptions | TableRow = {}) {
    assertDomainInput(values, 'TableRow');
    super();
    const preserve = values instanceof TableRow || preservesEnums(values);
    let v = preserve ? values : authoringOptions(values, 'TableRow', ['transpose', 'volume', 'fx1', 'fx2', 'fx3']);
    if (!preserve) {
      const defaults = tableDefaultData().rows[0]!;
      v = Object.fromEntries((['transpose','volume','fx1','fx2','fx3'] as const).map(key => [key, v[key] === undefined ? defaults[key] : v[key]]));
    }
    const fields = validated('TableRow', preserve ? v : {transpose:v.transpose,volume:v.volume,...rowFXInput(v as unknown as Record<string,unknown>, 'TableRow')}) as unknown as TableRowState;
    if (!preserve) requireSequencerVolume(fields.volume, 'TableRow.volume');
    this.#transpose=fields.transpose; this.#volume=fields.volume;
    exposeAccessors(this, ['transpose','volume']);
    this.#fx = Object.freeze(fields.fx.map(fx=>new FX({command:typeof fx.command==='number'?fx.command:fx.command.value,value:fx.value}))) as unknown as FixedTuple<FX, typeof collectionSizes.TableRow.fx>;
    exposeAccessors(this, ['fx1','fx2','fx3']);
    Object.freeze(this);
    registerDomainInstance(this, TableRow.prototype);
  }
  /** Stored transpose byte, 0–255. */
  get transpose(): number { return this.#transpose; }
  set transpose(value: number) { validateConstructor('TableRow', {transpose:value,volume:this.#volume,fx:this.#fx}); this.#transpose=value; }
  /** Authorable volume, 0–127; null represents unset. Reads and copies preserve other stored bytes. */
  get volume(): number | null { return this.#volume; }
  set volume(value: number | null) { requireSequencerVolume(value, 'TableRow.volume'); validateConstructor('TableRow', {transpose:this.#transpose,volume:value,fx:this.#fx}); this.#volume=value; }
  /** FX slot 1. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx1(): FX { return this.#fx[0]; }
  set fx1(value: FX) {
    const next = copyRowFX(value, 'TableRow.fx1');
    const slots = [...this.#fx]; slots[0] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.TableRow.fx>;
  }
  /** FX slot 2. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx2(): FX { return this.#fx[1]; }
  set fx2(value: FX) {
    const next = copyRowFX(value, 'TableRow.fx2');
    const slots = [...this.#fx]; slots[1] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.TableRow.fx>;
  }
  /** FX slot 3. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx3(): FX { return this.#fx[2]; }
  set fx3(value: FX) {
    const next = copyRowFX(value, 'TableRow.fx3');
    const slots = [...this.#fx]; slots[2] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.TableRow.fx>;
  }
  /** Independently copy all controls and FX bytes.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): TableRow { requireDomainInstance(this, TableRow.prototype, validationAt('TableRow.clone')); return new TableRow(this); }
  /** @internal */
  [cloneDomain](): TableRow { return this.clone(); }
}
const tableInstances=new WeakSet<object>();
/** Sixteen fixed editable rows with container-level command resolution.
 * @category Sequencing
 */
export class Table extends DomainObject {
  #rows: FixedTuple<TableRow, typeof collectionSizes.Table.rows>;
  #instrument: Instrument | undefined;
  /** Sixteen owned rows; edit their fields or replace a row with setRow, without resizing. */
  declare readonly rows: FixedTuple<TableRow, typeof collectionSizes.Table.rows>;
  /** Create a default table or independently copy supplied rows and FX.
   * @param values - Optional collection of exactly sixteen present rows.
   * @param instrument - Optional default editing instrument. Shared Song tables use their active instrument; unassigned tables have none.
   * @throws {@link M8ValidationError} for invalid rows or owner.
   * @remarks Independently copy a Table; the optional owner supplies destination context.
   */
  constructor(values?: TableOptions, instrument?: Instrument);
  /** Independently copy a Table; the optional owner supplies destination context. */
  constructor(values: Table, instrument?: Instrument);
  constructor(values: TableOptions | Table = {}, instrument?: Instrument) {
    assertDomainInput(values, 'Table');
    super(); const preserve = values instanceof Table || preservesEnums(values);
    const input = preserve ? values : authoringOptions(values, 'Table', ['rows']) as unknown as TableOptions;
    // Preserve existing row instances until their own copy boundary, so stored
    // outliers are not reclassified as newly authored values.
    const rows = input.rows === undefined && !preserve ? tableDefaultData().rows : input.rows;
    if (!Array.isArray(rows) || rows.length !== collectionSizes.Table.rows)
      throw validationError('Table.rows', 'exactly sixteen rows');
    const ownedRows = Array.from(rows, (row,index)=>{
      try {
        if (row === undefined || !Object.prototype.hasOwnProperty.call(rows,index)) throw validationError('TableRow','a present row options object or TableRow');
        return new TableRow(preserve ? preserveEnums(row) : row);
      }
      catch(error) { if(error instanceof M8ValidationError) throw rebaseValidationError(error, `Table.rows[${index}]`); throw error; }
    });
    validated('Table', {rows:ownedRows}); checkTableOwner(instrument); this.#instrument=instrument;
    this.#rows = stableCollection(ownedRows) as unknown as typeof this.rows;
    Object.defineProperty(this, 'rows', {enumerable:true, get:()=>this.#rows});
    tableInstances.add(this);
    Object.freeze(this);
    registerDomainInstance(this, Table.prototype);
  }
  /** Replace one row with an independent, lossless copy, including all three FX.
   * @param index Zero-based row 0–15 (M8 00–0F).
   * @param row A TableRow instance; construct options with new TableRow first.
   * @returns The installed copy with independently editable controls and FX.
   * @remarks Preserves transpose, volume and FX bytes, including stored outliers.
   * FX use this Table's default editing instrument, never the source Table's owner.
   * Song tables without an active instrument require explicit instrument context for instrument FX.
   * Per-call overrides remain available and do not change the default context.
   * Other rows keep their identities; retained row collections reflect replacements.
   * Song slots 00–7F share their Table with the corresponding active instrument. No
   * playback simulation is introduced. Original source bytes remain provenance.
   * @throws {@link M8ValidationError} for an invalid index or non-TableRow input;
   * rejection leaves the collection unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setRow(index: number, row: TableRow): TableRow {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Table.rows)
      throw validationError(validationAt('Table.setRow', 'index'), 'an integer from 0 through 15');
    if (!(row instanceof TableRow)) throw validationError(`Table.rows[${index}]`, 'a TableRow instance');
    const next = atValidationPath(`Table.rows[${index}]`, () => TableRow.prototype.clone.call(row) as TableRow);
    const rows = [...this.#rows]; rows[index] = next;
    this.#rows = updateCollection(this.#rows, rows) as unknown as typeof this.rows;
    return next;
  }
  /** Default editing instrument, if any; this does not guarantee the playback target. */
  get instrument(): Instrument | undefined { return this.#instrument; }
  /** Resolve one FX command using an explicit instrument or this table's editing context.
   * @param row - Zero-based row index, 0–15.
   * @param slot - Named FX property: fx1, fx2 or fx3.
   * @param instrument - Optional effective instrument; overrides the default for this call only.
   * @returns Command-name resolution, not a verdict on stored-byte validity. Missing context
   * and unrecognized codes return result states without throwing or modifying the FX.
   * @throws {@link M8ValidationError} for invalid indices or an invalid instrument (including null).
   * @remarks Does not execute FX or infer runtime instrument changes within a table.
   */
  resolveFX(row: number, slot: FXSlot, instrument?: Instrument): FXCommandResolution {
    checkFXPosition(this.rows, row, slot, this.constructor.name + '.resolveFX'); checkTableOwner(instrument, validationAt(this.constructor.name + '.resolveFX', 'instrument'));
    return resolveFXCommand(this.rows[row]![slot].command, instrument ?? this.#instrument);
  }
  /** Display only one FX command name, delegating to FX.commandDisplay with container context.
   * @param row - Zero-based row index, 0–15.
   * @param slot - Named FX property: fx1, fx2 or fx3.
   * @param instrument - Optional active instrument override, with the same rules as resolveFX.
   * @returns A label such as PLY or AT1, or ---. Format the argument separately with display.hex(fx.value).
   * @throws {@link M8ValidationError} for invalid indices or an invalid instrument, including null.
   * @remarks Display does not change either byte. Use resolveFX and FX.command to distinguish
   * unresolved/unrecognized commands from the FF unset sentinel. Unknown-code dashes are an
   * API fallback, not a claim of device behavior for every byte. No transient M8 label cache is emulated.
   */
  fxCommandDisplay(row: number, slot: FXSlot, instrument?: Instrument): string {
    checkFXPosition(this.rows, row, slot, 'Table.fxCommandDisplay'); checkTableOwner(instrument, validationAt('Table.fxCommandDisplay', 'instrument'));
    return this.rows[row]![slot].commandDisplay(instrument ?? this.#instrument);
  }
  /** Independently copy every row and FX, retaining owner context without installation.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Table { requireDomainInstance(this, Table.prototype, validationAt('Table.clone')); return new Table({rows:this.rows}, this.#instrument); }
  /** @internal */
  [cloneDomain](): Table { return this.clone(); }
}
function checkTableOwner(instrument: Instrument | undefined, path: ValidationLocation = 'Table.instrument'): void {
  if (instrument !== undefined && (!(instrument instanceof Instrument) || !instrumentStates.has(instrument) || instrumentState(instrument).type === 'none'))
    throw validationError(path, 'an active Instrument instance, or omit the argument');
}
function checkFXPosition(rows: readonly unknown[], row: number, slot: FXSlot, context: string): void {
  if (!Number.isInteger(row) || row < 0 || row >= rows.length)
    throw validationError(validationAt(context, 'row'), `an integer from 0 through ${rows.length-1}`);
  if (slot !== 'fx1' && slot !== 'fx2' && slot !== 'fx3')
    throw validationError(validationAt(context, 'slot'), 'fx1, fx2 or fx3');
}
function resolveFXCommand(value: number | null, instrument?: Instrument): FXCommandResolution {
  if(value === null || value === 255) return Object.freeze({status:'unset'});
  if (!instrument && requiresInstrument(value)) return Object.freeze({status:'requires_instrument', value});
  const command = instrument ? resolveTableCommand(value, instrumentState(instrument).type as InstrumentTypeWithModulators,
    instrumentSlots.get(instrument)!.map(slot=>slot.type)) : resolveTableCommand(value);
  return command.known ? Object.freeze({status:'resolved', command}) : Object.freeze({status:'unrecognized', value});
}
function resolveNamedFX(name: string | null, instrument: Instrument | undefined, path: ValidationLocation): FXCommand | null {
  checkTableOwner(instrument, validationChild(path, 'instrument'));
  const unset = catalogs.sequencing_6_5_0_fx_command[255];
  if(name === null || name === unset.id || name === unset.label) return null;
  if (typeof name !== 'string' || name.length === 0)
    throw validationError(validationChild(path, 'name'), 'a nonempty canonical command ID or exact M8 label');
  checkTableOwner(instrument, validationChild(path, 'instrument'));
  const matches: FXCommand[] = [];
  // Search the same resolved catalog used for display, never a union of other
  // instruments' possible meanings. One byte counts once even if ID equals label.
  for (let value = 0; value <= 0xff; value++) {
    const result = resolveFXCommand(value, instrument);
    if (result.status === 'resolved' && (result.command.id === name || result.command.label === name)) matches.push(result.command);
  }
  if (matches.length === 1) return matches[0]!;
  if (matches.length > 1)
    throw validationError(validationChild(path, 'name'), `an unambiguous command ID; ${JSON.stringify(name)} matches bytes ${matches.map(c=>display.hex(c.value)).join(', ')}`);
  if (!instrument && instrumentCommandName(name))
    throw validationError(validationChild(path, 'instrument'), `an active Instrument to resolve ${JSON.stringify(name)} using its type and current modulator slots`);
  throw validationError(validationChild(path, 'name'), `a canonical ID or exact M8 label available in ${instrument ? instrument.type + ' and its current modulator slots' : 'the shared command catalog (supply an Instrument for contextual names)'}`);
}
function phraseFXContext(phrase: Phrase, row: number, instrument?: Instrument): Instrument | undefined {
  if (instrument) return instrument;
  let context: Instrument | undefined;
  for (let index=0; index<=row; index++) {
    const step = phrase.rows[index]!;
    if (step.instrument !== null) {
      const candidate = phraseInstruments.get(phrase)![step.instrument];
      context = candidate && candidate.type !== 'none' ? candidate : undefined;
    }
    if ([step.fx1,step.fx2,step.fx3].some(fx => uncertainPhraseCommands.has(resolveTableCommand(fx.command ?? 255).id ?? ''))) context = undefined;
  }
  return context;
}
/** @internal Stored note labels and outliers remain separate from numeric authoring. */
export type PhraseRowState = S['phrases'][number]['rows'][number];
/** @internal */
export type PhraseState = S['phrases'][number];
function authoredPhraseNote(value: unknown): PhraseNote | null {
  if(value===null || value===255) return null;
  if(typeof value!=='number') throw validationError('PhraseRow.note','a numeric note code');
  const note=resolveEnum(catalogs.sequencing_6_5_0_note,value,'PhraseRow.note');
  requireKnownEnum(note,'PhraseRow.note');return note;
}
/** An editable phrase row with derived note labels and three editable FX slots.
 * @category Sequencing
 */
export class PhraseRow extends DomainObject {
  #fx: FixedTuple<FX, typeof collectionSizes.PhraseRow.fx>;
  /** Resolve a note code, canonical ID or exact M8 label without editing.
   * @param input - Integer byte or case-sensitive catalog name.
   * @returns An immutable named value; unknown numeric bytes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid numbers or unknown/ambiguous names.
   */
  static resolveNote(input: number | string | null): PhraseNote | null {
    return resolveNullableEnum(catalogs.sequencing_6_5_0_note,input,255,validationAt('PhraseRow.resolveNote'));
  }
  #note: number;
  #instrument: number | null;
  #volume: number | null;
  /** Immutable note choice or null. Assign 00–7F, 80 (OFF), or null (FF normalizes to null).
   * Use PhraseRow.resolveNote(label)?.value ?? null for named selection. Unknown loaded bytes
   * survive unrelated edits and copies. Invalid assignments leave the row unchanged.
   */
  get note(): PhraseNote | null { return this.#note === 255 ? null : enumValue(catalogs.sequencing_6_5_0_note,this.#note); }
  set note(value: number | null) { this.#note=authoredPhraseNote(value)?.value ?? 255; }
  /** Instrument bank index 0–127 or null to clear. FX resolution reads current references;
   * changing this field does not rewrite FX bytes. Stored outliers survive other edits.
   */
  get instrument(): number | null { return this.#instrument; }
  set instrument(value: number | null) { requireMIDIData(value,'PhraseRow.instrument',true);this.#instrument=value; }
  /** Step volume 0–127 or null to clear. Invalid edits leave state unchanged;
   * unknown loaded volume bytes survive unrelated edits and copies.
   */
  get volume(): number | null { return this.#volume; }
  set volume(value: number | null) { requireSequencerVolume(value,'PhraseRow.volume');this.#volume=value; }
  /** Copy numeric inputs or an existing row into independent state.
   * @param values - Optional overrides. Note, instrument and volume default to unset; FX default to empty.
   * @throws {@link M8ValidationError} for invalid choices, fields or collections.
   * @remarks Copy an existing row losslessly, with independent FX.
   */
  constructor(values?: PhraseRowOptions);
  /** Copy an existing row losslessly, with independent FX. */
  constructor(values: PhraseRow);
  constructor(values: PhraseRowOptions | PhraseRow = {}) {
    assertDomainInput(values, 'PhraseRow');
    super(); const preserve = values instanceof PhraseRow || preservesEnums(values);
    let input: unknown=values;
    if(!preserve) {
      const supplied=authoringOptions(values,'PhraseRow',['note','instrument','volume','fx1','fx2','fx3']);
      const keys=['note','instrument','volume','fx1','fx2','fx3'] as const;
      const defaults=keys.some(key=>supplied[key]===undefined)?phraseDefaultData().rows[0]!:undefined;
      const v=Object.fromEntries(keys.map(key=>[key,supplied[key]===undefined?defaults![key]:supplied[key]]));
      const note=authoredPhraseNote(v.note);
      requireSequencerVolume(v.volume,'PhraseRow.volume');
      requireMIDIData(v.instrument,'PhraseRow.instrument',true);
      input={note,instrument:v.instrument,volume:v.volume,...rowFXInput(v, 'PhraseRow')};
    }
    const fields=validated('PhraseRow',input) as PhraseRowState;
    this.#note=fields.note?.value ?? 255;this.#instrument=fields.instrument;this.#volume=fields.volume;
    exposeAccessors(this,['note','instrument','volume']);
    this.#fx = Object.freeze(fields.fx.map(x=>new FX({command:typeof x.command==='number'?x.command:x.command.value,value:x.value}))) as unknown as FixedTuple<FX, typeof collectionSizes.PhraseRow.fx>;
    exposeAccessors(this, ['fx1','fx2','fx3']);
    Object.freeze(this);
    registerDomainInstance(this, PhraseRow.prototype);
  }
  /** FX slot 1. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx1(): FX { return this.#fx[0]; }
  set fx1(value: FX) {
    const next = copyRowFX(value, 'PhraseRow.fx1');
    const slots = [...this.#fx]; slots[0] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.PhraseRow.fx>;
  }
  /** FX slot 2. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx2(): FX { return this.#fx[1]; }
  set fx2(value: FX) {
    const next = copyRowFX(value, 'PhraseRow.fx2');
    const slots = [...this.#fx]; slots[1] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.PhraseRow.fx>;
  }
  /** FX slot 3. Assign an FX instance to install an independent byte-preserving copy.
   * @throws {@link M8ValidationError} for invalid input; the row remains unchanged.
   * @remarks The FX retains no owner; use the destination container for contextual resolution.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  get fx3(): FX { return this.#fx[2]; }
  set fx3(value: FX) {
    const next = copyRowFX(value, 'PhraseRow.fx3');
    const slots = [...this.#fx]; slots[2] = next;
    this.#fx = Object.freeze(slots) as unknown as FixedTuple<FX, typeof collectionSizes.PhraseRow.fx>;
  }
  /** Independently copy the row and FX, preserving unknown stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): PhraseRow { requireDomainInstance(this, PhraseRow.prototype, validationAt('PhraseRow.clone')); return new PhraseRow(this); }
  /** @internal */
  [cloneDomain](): PhraseRow { return this.clone(); }
}
/** A sixteen-row phrase with conservative, local FX context resolution.
 * @category Sequencing
 */
export class Phrase extends DomainObject {
  #rows: FixedTuple<PhraseRow, typeof collectionSizes.Phrase.rows>;
  /** Fixed phrase rows with editable note, instrument, volume and FX controls. */
  declare readonly rows: FixedTuple<PhraseRow, typeof collectionSizes.Phrase.rows>;
  /** Create default rows or copy supplied rows, optionally associated with a Song's instrument bank.
   * @param values - Optional collection of sixteen present row options or instances.
   * @param instruments - Actual Song instruments used to interpret explicit instrument cells.
   * @throws {@link M8ValidationError} for invalid rows or instrument entries.
   * @remarks Copy rows losslessly; context is detached unless an instrument bank is supplied.
   */
  constructor(values?: PhraseOptions, instruments?: readonly Instrument[]);
  /** Copy rows losslessly; context is detached unless an instrument bank is supplied. */
  constructor(values: Phrase, instruments?: readonly Instrument[]);
  constructor(values: PhraseOptions | Phrase = {}, instruments: readonly Instrument[] = []) {
    assertDomainInput(values, 'Phrase');
    super(); const preserve = values instanceof Phrase || preservesEnums(values);
    let input=preserve?validated('Phrase',values):authoringOptions(values,'Phrase',['rows']);
    if(!preserve && input.rows===undefined) input={...input,rows:phraseDefaultData().rows};
    if(!Array.isArray(input.rows)||input.rows.length!==collectionSizes.Phrase.rows)
      throw validationError('Phrase.rows','exactly sixteen rows');
    const rows=Array.from(input.rows,(row,index)=>{
      try { if(row===undefined || !Object.prototype.hasOwnProperty.call(input.rows,index)) throw validationError('PhraseRow','a present PhraseRow or row options'); return new PhraseRow(preserve?preserveEnums(row as object) as unknown as PhraseRowOptions:row); }
      catch(e){if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Phrase.rows[${index}]`);throw e;}
    });
    if (!Array.isArray(instruments) || Array.from(instruments).some(i => !(i instanceof Instrument) || !instrumentStates.has(i)))
      throw validationError('Phrase.instruments', 'an array of Instrument instances');
    phraseInstruments.set(this, Object.freeze([...instruments]));
    this.#rows = stableCollection(rows) as unknown as typeof this.rows;
    Object.defineProperty(this, 'rows', {enumerable:true, get:()=>this.#rows});
    Object.freeze(this);
    registerDomainInstance(this, Phrase.prototype);
  }
  /** Replace one row with an independent, lossless copy, including all three FX.
   * @param index Zero-based row 0–15 (M8 00–0F).
   * @param row A PhraseRow instance; construct options with new PhraseRow first.
   * @returns The installed copy, with independently editable FX.
   * @remarks Stored note, instrument, volume and FX values are preserved. Instrument
   * references are not imported or remapped. FX resolution uses this Phrase's
   * instrument bank and current local row history, never the source Phrase's context.
   * Unknown context remains explicit under the existing conservative resolution rules.
   * Other rows retain their identities. Retained row collections reflect replacements.
   * This does not simulate playback or rewrite original source bytes.
   * @throws {@link M8ValidationError} for an invalid index or non-PhraseRow input;
   * rejection leaves the collection unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setRow(index: number, row: PhraseRow): PhraseRow {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Phrase.rows)
      throw validationError(validationAt('Phrase.setRow', 'index'), 'an integer from 0 through 15');
    if (!(row instanceof PhraseRow)) throw validationError(`Phrase.rows[${index}]`, 'a PhraseRow instance');
    const next = atValidationPath(`Phrase.rows[${index}]`, () => PhraseRow.prototype.clone.call(row));
    const rows = [...this.#rows]; rows[index] = next;
    this.#rows = updateCollection(this.#rows, rows) as unknown as typeof this.rows;
    return next;
  }
  /** Resolve an FX command with explicit context or conservative phrase-local instrument history.
   * @param row - Zero-based row index, 0–15.
   * @param slot - Named FX property: fx1, fx2 or fx3.
   * @param instrument - Optional effective instrument overriding local inference for this call.
   * @returns Command-name resolution, not a verdict on stored-byte validity. Missing context
   * and unrecognized codes return result states without throwing or modifying the FX.
   * @throws {@link M8ValidationError} for invalid indices or an invalid instrument (including null).
   * @remarks Incoming track state is unknown. Instrument changes, conditional/random execution and
   * control flow invalidate local inference until a later unconditional explicit instrument cell.
   * This is editing context, not a playback simulation or a guarantee across entry paths.
   */
  resolveFX(row: number, slot: FXSlot, instrument?: Instrument): FXCommandResolution {
    checkFXPosition(this.rows, row, slot, this.constructor.name + '.resolveFX'); checkTableOwner(instrument, validationAt(this.constructor.name + '.resolveFX', 'instrument'));
    return resolveFXCommand(this.rows[row]![slot].command, phraseFXContext(this, row, instrument));
  }
  /** Display only one FX command name, delegating to FX.commandDisplay with container context.
   * @param row - Zero-based row index, 0–15.
   * @param slot - Named FX property: fx1, fx2 or fx3.
   * @param instrument - Optional active instrument override, with the same rules as resolveFX.
   * @returns A label such as PLY or AT1, or ---. Format the argument separately with display.hex(fx.value).
   * @throws {@link M8ValidationError} for invalid indices or an invalid instrument, including null.
   * @remarks Display does not change either byte. Use resolveFX and FX.command to distinguish
   * unresolved/unrecognized commands from the FF unset sentinel. Unknown-code dashes are an
   * API fallback, not a claim of device behavior for every byte. No transient M8 label cache is emulated.
   */
  fxCommandDisplay(row: number, slot: FXSlot, instrument?: Instrument): string {
    checkFXPosition(this.rows, row, slot, 'Phrase.fxCommandDisplay'); checkTableOwner(instrument, validationAt('Phrase.fxCommandDisplay', 'instrument'));
    return this.rows[row]![slot].commandDisplay(phraseFXContext(this, row, instrument));
  }
  /** Independently copy rows and FX while retaining instrument-bank context references.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Phrase { requireDomainInstance(this, Phrase.prototype, validationAt('Phrase.clone')); return new Phrase(this,phraseInstruments.get(this)); }
  /** @internal */
  [cloneDomain](): Phrase { return this.clone(); }
}
// Conservative barriers, not an emulation of command ordering or conditional execution.
const phraseInstruments = new WeakMap<Phrase, readonly Instrument[]>();
const uncertainPhraseCommands = new Set(['instrument', 'chance', 'nth', 'randomize', 'randomize_left', 'hop', 'song_hop', 'delay', 'repeat']);
/** Optional Chain row inputs; missing or undefined fields use M8 defaults. @category Sequencing */
export interface ChainRowOptions {
  /** Phrase index 0–254, or null for unset (--). Defaults to null. */
  readonly phrase?: number | null;
  /** Note transpose offset, 0–255; cannot be unset. Defaults to zero. */
  readonly transpose?: number;
}
/** Optional inputs for a sixteen-row Chain. @category Sequencing */
export interface ChainOptions {
  /** Exactly sixteen present rows when supplied; omission creates independent defaults. */
  readonly rows?: readonly (ChainRowOptions | ChainRow)[];
}
/** @internal */
export type ChainRowState = S['chains'][number]['rows'][number];
/** @internal */
export type ChainState = S['chains'][number];
function requireChainPhrase(value: unknown): void {
  if(value!==null && (typeof value!=='number' || !Number.isInteger(value) || value<0 || value>=collectionSizes.Song.phrases))
    throw validationError('ChainRow.phrase',`an integer from 0 through ${collectionSizes.Song.phrases-1}, or null for unset`);
}
/** Editable phrase reference and transpose offset with atomic validation. @category Sequencing */
export class ChainRow extends DomainObject {
  #phrase: number | null;
  #transpose: number;
  /** Phrase index 0–254, or null to clear the reference. Invalid edits leave the row unchanged. */
  get phrase(): number | null { return this.#phrase; }
  set phrase(value: number | null) {
    requireChainPhrase(value);
    validateConstructor('ChainRow',{phrase:value,transpose:this.#transpose});
    this.#phrase=value;
  }
  /** Transpose offset byte, 0–255; cannot be unset. No signed interpretation is applied.
   * @throws {@link M8ValidationError} for non-integer or out-of-range assignments; the row stays unchanged.
   */
  get transpose(): number { return this.#transpose; }
  set transpose(value: number) {
    if(typeof value !== 'number') throw validationError('ChainRow.transpose','an integer byte from 0 through 255');
    validateConstructor('ChainRow',{phrase:this.#phrase,transpose:value});
    this.#transpose=value;
  }
  /** Complete omitted controls from M8 defaults and independently copy row inputs.
   * @throws {@link M8ValidationError} for invalid fields or unrecognized options.
   * @remarks Copy an existing row without normalizing stored values.
   */
  constructor(values?: ChainRowOptions);
  /** Copy an existing row without normalizing stored values. */
  constructor(values: ChainRow);
  constructor(values: ChainRowOptions | ChainRow = {}) {
    assertDomainInput(values, 'ChainRow');
    super();
    const preserve=values instanceof ChainRow || preservesEnums(values);
    let input=preserve?values:authoringOptions(values,'ChainRow',['phrase','transpose']);
    if(!preserve) {
      const defaults=input.phrase===undefined || input.transpose===undefined?chainDefaultData().rows[0]!:undefined;
      input={phrase:input.phrase===undefined?defaults!.phrase:input.phrase,transpose:input.transpose===undefined?defaults!.transpose:input.transpose};
    }
    if(!preserve) requireChainPhrase(input.phrase);
    const fields=validated('ChainRow',input) as ChainRowState;
    this.#phrase=fields.phrase;this.#transpose=fields.transpose;
    exposeAccessors(this,['phrase','transpose']);
    Object.freeze(this);
    registerDomainInstance(this, ChainRow.prototype);
  }
  /** Independently copy the stored reference and offset.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): ChainRow { requireDomainInstance(this, ChainRow.prototype, validationAt('ChainRow.clone')); return new ChainRow(this); }
  /** @internal */
  [cloneDomain](): ChainRow { return this.clone(); }
}
/** Sixteen independently owned, editable Chain rows in a fixed collection. @category Sequencing */
export class Chain extends DomainObject {
  #rows: FixedTuple<ChainRow, typeof collectionSizes.Chain.rows>;
  /** Fixed rows in M8 order 00–0F. */
  declare readonly rows: FixedTuple<ChainRow, typeof collectionSizes.Chain.rows>;
  /** Create sixteen default rows or validate and independently copy a complete collection.
   * @throws {@link M8ValidationError} for invalid rows or unrecognized options.
   * @remarks Copy an existing Chain without normalizing stored values.
   */
  constructor(values?: ChainOptions);
  /** Copy an existing Chain without normalizing stored values. */
  constructor(values: Chain);
  constructor(values: ChainOptions | Chain = {}) {
    assertDomainInput(values, 'Chain');
    super(); const preserve=values instanceof Chain || preservesEnums(values);
    let input=preserve?validated('Chain',values):authoringOptions(values,'Chain',['rows']);
    if(!preserve && input.rows===undefined) input={...input,rows:chainDefaultData().rows};
    if(!Array.isArray(input.rows)||input.rows.length!==collectionSizes.Chain.rows)
      throw validationError('Chain.rows',`exactly ${collectionSizes.Chain.rows} rows`);
    const rows=Array.from(input.rows,(row,index)=>{
      try{if(row===undefined || !Object.prototype.hasOwnProperty.call(input.rows,index)) throw validationError('ChainRow','a present ChainRow or row options');return new ChainRow(preserve?preserveEnums(row):row);}
      catch(e){if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Chain.rows[${index}]`);throw e;}
    });
    this.#rows = stableCollection(rows) as unknown as typeof this.rows;
    Object.defineProperty(this,'rows',{enumerable:true,get:()=>this.#rows});
    Object.freeze(this);
    registerDomainInstance(this, Chain.prototype);
  }
  /** Replace one row with an independent copy of its stored reference and transpose.
   * @param index Zero-based row 0–15 (M8 00–0F).
   * @param row A ChainRow instance; construct options with new ChainRow first.
   * @returns The installed copy, independently editable from the supplied row.
   * @remarks Phrase references are copied as numbers or null; no Phrase is imported,
   * remapped or changed. Unset rows do not discard later rows. Other rows keep their
   * identities. The sixteen-entry collection retains its identity and reflects replacements. Stored values survive copying and parent Song cloning.
   * @throws {@link M8ValidationError} for an invalid index or non-ChainRow input;
   * rejection leaves the collection unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setRow(index: number, row: ChainRow): ChainRow {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Chain.rows)
      throw validationError(validationAt('Chain.setRow', 'index'), 'an integer from 0 through 15');
    if (!(row instanceof ChainRow)) throw validationError(`Chain.rows[${index}]`, 'a ChainRow instance');
    const next = atValidationPath(`Chain.rows[${index}]`, () => ChainRow.prototype.clone.call(row));
    const rows = [...this.#rows]; rows[index] = next;
    this.#rows = updateCollection(this.#rows, rows) as unknown as typeof this.rows;
    return next;
  }
  /** Independently copy all sixteen rows.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Chain { requireDomainInstance(this, Chain.prototype, validationAt('Chain.clone')); return new Chain(this); }
  /** @internal */
  [cloneDomain](): Chain { return this.clone(); }
}
/** Editable inputs only; swing is always computed. @category Sequencing */
export interface GrooveOptions {
  /** Exactly sixteen step tick counts (M8 TIC), in row order 00–0F.
   * Each is an integer 0–254 or null for unset (--). Zero skips a Phrase step;
   * unset loops playback to the beginning of the groove. Later entries remain stored.
   */
  readonly steps?: readonly (number | null)[];
  /** Supported resolution, default 24: 24, 48, 96 or 192. */
  readonly ppq?: Ppq;
}
/** @internal */
export type GrooveState = S['grooves'][number];
const hydrateGroove = Symbol('hydrateGroove');
const grooveSelectors = new WeakMap<object,number>();
/** @internal Original PPQ selector for preservation checks and future writing. */
export function grooveSelectorOf(value: Groove): number { return grooveSelectors.get(value)!; }
/** @internal */
export function grooveFromValues(values: GrooveState, selector?: number): Groove { return Groove[hydrateGroove](values,selector); }
/** An editable sixteen-step groove with explicit PPQ conversion and derived swing percentages.
 * @category Sequencing
 */
export class Groove extends DomainObject {
  #selector: number;
  #steps: FixedTuple<number | null, typeof collectionSizes.Groove.steps>;
  #swing: FixedTuple<number | null, typeof collectionSizes.Groove.swing>;
  /** Known PPQ resolution, or undefined for an unknown stored selector. Use setPPQ to convert. */
  get ppq(): Ppq | undefined { return decodePpq(this.#selector); }
  /** Tick counts for the sixteen steps, indexed 0–15 (M8 rows 00–0F).
   * Values are 0–254 or null for unset (--). Zero skips a Phrase step; an unset
   * row loops groove playback to the beginning. Entries after it remain stored.
   * The collection is fixed and read-only; retained references reflect setStep and setPPQ edits.
   */
  get steps(): FixedTuple<number | null, typeof collectionSizes.Groove.steps> { return this.#steps; }
  /** Eight displayed swing percentages for sequential, non-overlapping step pairs.
   * Index 0 uses rows 00–01, index 1 uses 02–03, through index 7 using 0E–0F.
   * For positive, set tick counts a and b, the percentage is 100 * a / (a + b),
   * truncated to one decimal place. PPQ does not change this ratio.
   * An entry is null when the percentage is undisplayed: either or both steps
   * are unset (--), or either tick count is zero. All eight positions remain present.
   * Pairs after an earlier unset row are still evaluated for display; this does
   * not imply playback reaches those rows. Stable, fixed, read-only collection, updated
   * after each successful step edit or PPQ conversion.
   */
  get swing(): FixedTuple<number | null, typeof collectionSizes.Groove.swing> { return this.#swing; }
  /** Construct from sixteen TIC values and a supported PPQ, or copy an existing Groove losslessly. */
  constructor(options: GrooveOptions | Groove = {}) {
    assertDomainInput(options, 'Groove');
    super();
    const copying = options instanceof Groove;
    const selector = grooveSelectors.get(options);
    const input = copying ? options : authoringOptions(options, 'Groove', ['steps','ppq']);
    const v = copying || selector !== undefined ? input : completeDefaults(input,canonicalDefaults<Required<GrooveOptions>>('song/6.5.0/default',['grooves',0]));
    if (!copying && selector === undefined && ![24,48,96,192].includes(v.ppq as number))
      throw validationError('Groove.ppq', 'one of 24, 48, 96 or 192');
    const steps = v.steps;
    if (!Array.isArray(steps) || steps.length !== collectionSizes.Groove.steps)
      throw validationError('Groove.steps', 'exactly 16 TIC values');
    const ticks = Array.from(steps);
    ticks.forEach((tick,index)=>{
      if (tick !== null && (typeof tick !== 'number' || !Number.isInteger(tick) || tick < 0 || tick > 254))
        throw validationError(`Groove.steps[${index}]`, 'an integer from 0 through 254, or null for unset');
    });
    const state = validated('Groove', {steps:ticks,ppq:v.ppq,swing:swingPercentages(ticks.map(x=>x===null?255:x))});
    this.#steps=stableCollection([...state.steps]) as unknown as typeof this.steps;
    this.#swing=stableCollection([...state.swing]) as unknown as typeof this.swing;
    this.#selector=copying ? options.#selector : selector ?? [24,48,96,192].indexOf(state.ppq as Ppq);
    grooveSelectors.set(this,this.#selector);
    exposeAccessors(this, ['ppq','steps','swing']);
    Object.freeze(this);
    registerDomainInstance(this, Groove.prototype);
  }
  /** Set one step's TIC count without changing any other step or PPQ.
   * @param index Zero-based step index 0–15 (M8 rows 00–0F).
   * @param value Integer 0–254, or null for unset (--). Zero remains distinct from unset.
   * @throws {@link M8ValidationError} for an invalid index or value; state stays unchanged.
   * @remarks Swing is recomputed from the updated steps. This does not emulate M8
   * paired-edit gestures or rescale TIC counts. Unknown stored PPQ selectors survive edits.
   */
  setStep(index: number, value: number | null): void {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Groove.steps)
      throw validationError(validationAt('Groove.setStep', 'index'), 'an integer from 0 through 15');
    if (value !== null && (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 254))
      throw validationError(`Groove.steps[${index}]`, 'an integer from 0 through 254, or null for unset');
    const steps = [...this.#steps];
    steps[index] = value;
    const swing = swingPercentages(steps.map(x => x === null ? 255 : x));
    this.#steps = updateCollection(this.#steps, steps) as typeof this.steps;
    this.#swing = updateCollection(this.#swing, swing) as typeof this.swing;
  }
  /** Convert resolution through successive supported PPQ transitions.
   * @param ppq Target resolution: 24, 48, 96 or 192.
   * @remarks Each upward step doubles TIC counts; results above 254 become unset.
   * Each downward step halves counts, rounding ties to even. Unset stays unset;
   * all sixteen steps are processed, including those after an unset step.
   * Multi-step conversions retain intermediate rounding and overflow. Selecting
   * the existing resolution is a no-op. Retained step/swing collections reflect conversion.
   * Ordinary increases are verified through 192 on 6.6.3C; odd-value rounding
   * is verified for sampled 48-to-24 values and overflow for sampled 24-to-48
   * values. Applying those rules at other resolutions/firmware is inferred.
   * @throws {@link M8ValidationError} for an unsupported target or unknown source
   * PPQ. Rejection leaves all state unchanged; unknown selectors survive reads/clones.
   */
  setPPQ(ppq: Ppq): void {
    const target = [24,48,96,192].indexOf(ppq);
    if (target < 0) throw validationError('Groove.ppq', 'one of 24, 48, 96 or 192');
    if (this.ppq === undefined)
      throw validationError('Groove.ppq', 'a known source PPQ before conversion; stored selector is unknown');
    if (target === this.#selector) return;
    let steps = [...this.#steps];
    const direction = target > this.#selector ? 1 : -1;
    for (let selector = this.#selector; selector !== target; selector += direction) {
      steps = steps.map(value => {
        if (value === null) return null;
        if (direction > 0) return value > 127 ? null : value * 2;
        const floor = Math.floor(value / 2);
        return value % 2 === 0 ? floor : floor + floor % 2;
      });
    }
    const swing = swingPercentages(steps.map(value => value === null ? 255 : value));
    this.#steps = updateCollection(this.#steps, steps) as typeof this.steps;
    this.#swing = updateCollection(this.#swing, swing) as typeof this.swing;
    this.#selector = target;
    grooveSelectors.set(this, target);
  }
  /** Independent copy retaining the current PPQ selector, including unknown bytes.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Groove { requireDomainInstance(this, Groove.prototype, validationAt('Groove.clone')); return new Groove(this); }
  /** @internal */
  [cloneDomain](): Groove { return this.clone(); }
  /** @internal */
  static [hydrateGroove](values: GrooveState, selector?: number): Groove {
    if (values instanceof Groove) return values.clone();
    const raw = selector ?? (values.ppq === undefined ? undefined : [24,48,96,192].indexOf(values.ppq));
    if (raw === undefined || !Number.isInteger(raw) || raw < 0 || raw > 255)
      throw validationError('Groove.ppq', 'an original PPQ selector for hydration');
    const input={steps:values.steps,ppq:Ppq.PPQ24};
    grooveSelectors.set(input,raw);return new Groove(input);
  }
}

/** Inputs for a track at one Song row. @category Sequencing */
export interface SongRowTrackOptions {
  /** Chain reference 00–FE, or null for an unset cell. */
  readonly chain?: number | null;
  /** Bookmark enablement, independent of the chain reference. */
  readonly bookmarked?: boolean;
}
/** One track's chain and bookmark at a single Song row. @category Sequencing */
export class SongRowTrack extends DomainObject {
  #chain: number | null;
  #bookmarked: boolean;
  /** Copy complete inputs into independent editable state. */
  constructor(options: SongRowTrackOptions = {}) {
    assertDomainInput(options, 'SongRowTrack');
    super();
    const input = options instanceof SongRowTrack ? {chain: options.chain, bookmarked: options.bookmarked} : options;
    const supplied=authoringOptions(input,'SongRowTrack',['chain','bookmarked']);
    const v = validated('SongRowTrack', options instanceof SongRowTrack ? supplied : completeDefaults(supplied,canonicalDefaults<Required<SongRowTrackOptions>>('song/6.5.0/default',['rows',0,'tracks','1']))) as unknown as Required<SongRowTrackOptions>;
    this.#chain = v.chain; this.#bookmarked = v.bookmarked;
    exposeAccessors(this, ['chain','bookmarked']); Object.freeze(this);
    registerDomainInstance(this, SongRowTrack.prototype);
  }
  /** Chain reference 00–FE. Assign null to unset; assignment leaves the bookmark unchanged.
   * @throws {@link M8ValidationError} for invalid references or types.
   */
  get chain(): number | null { return this.#chain; }
  set chain(value: number | null) {
    if(value!==null && typeof value!=='number') throw validationError('SongRowTrack.chain','a numeric chain reference or null');
    validateConstructor('SongRowTrack', {chain:value, bookmarked:this.#bookmarked}); this.#chain = value;
  }
  /** Read-only bookmark state. Use enableBookmark/disableBookmark to edit. */
  get bookmarked(): boolean { return this.#bookmarked; }
  /** Enable the bookmark without assigning a chain. Repeated calls keep it enabled. */
  enableBookmark(): void { this.#bookmarked = true; }
  /** Disable the bookmark without clearing the chain. Repeated calls keep it disabled. */
  disableBookmark(): void { this.#bookmarked = false; }
  /** Independently copy chain and bookmark state.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): SongRowTrack { requireDomainInstance(this, SongRowTrack.prototype, validationAt('SongRowTrack.clone')); return new SongRowTrack(this); }
  /** @internal */
  [cloneDomain](): SongRowTrack { return this.clone(); }
}
/** Fixed property keys matching M8's track numbers, 1–8. @category Sequencing */
export type SongTrackNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** Eight owned tracks addressed by M8 number, not array index. @category Sequencing */
export type SongRowTracks = {readonly [track in SongTrackNumber]: SongRowTrack};
/** Authoring inputs for one eight-track Song row. @category Sequencing */
export interface SongRowOptions {
  /** Exactly keys 1–8. Each entry is copied; slots cannot be replaced. */
  readonly tracks?: {readonly [track in SongTrackNumber]: SongRowTrackOptions};
  /** Valid numeric color or matching EnumValue; null means the layout has no row colors. */
  readonly bookmarkColor?: number | EnumValue<typeof catalogs.song_6_6_2_row_bookmark_color_value> | null;
}
/** @internal Parsed row state; the packed mask is not a public authoring input. */
export type SongRowState = S['rows'][number];
const hydrateSongRow = Symbol('hydrateSongRow');
const rowStates = new WeakMap<SongRow, () => SongRowState>();
/** @internal Storage projection used by validation and future serialization. */
export function songRowStateOf(row: SongRow): SongRowState {
  const state = rowStates.get(row);
  if (!state) throw validationError('SongRow', 'a valid SongRow instance');
  return state();
}
function bookmarkColorInput(input: unknown): NonNullable<SongRowState['bookmarkColor']> {
  const code = typeof input === 'object' && input !== null ? (input as {value?:unknown}).value : input;
  if (typeof code !== 'number') throw validationError('SongRow.bookmarkColor', 'a valid numeric color or matching EnumValue');
  const value = atValidationPath('SongRow.bookmarkColor', () => SongRow.resolveBookmarkColor(code));
  requireKnownEnum(value, 'SongRow.bookmarkColor');
  if (typeof input === 'object' && input !== null) {
    const supplied = input as Record<string, unknown>;
    if (supplied.known !== value.known || supplied.id !== value.id || supplied.label !== value.label)
      throw validationError('SongRow.bookmarkColor', 'an EnumValue matching the row bookmark color catalog');
  }
  return value;
}
/** An eight-track Song row with independent chain, track-bookmark and row-color editing.
 * @category Sequencing
 * @remarks Use tracks[1] through tracks[8], matching the M8 UI. This is a fixed object, not an array.
 */
export class SongRow extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #color: SongRowState['bookmarkColor'];
  /** Eight owned track objects. Keys 1–8 cannot be added, removed or replaced. */
  readonly tracks: SongRowTracks;
  /** Copy complete row inputs into independently owned tracks.
   * @throws {@link M8ValidationError} for invalid keys, values or types.
   * @remarks Independently copy a row, preserving unknown stored color values.
   */
  constructor(options: SongRowOptions | undefined, schema: SchemaOptions);
  /** Independently copy a row, preserving unknown stored color values. */
  constructor(options: SongRow, schema?: SchemaOptions);
  constructor(options: SongRowOptions | SongRow = {}, schema?: SchemaOptions) {
    assertDomainInput(options, 'SongRow');
    super(); bindSchema(this,'songRow',schema,'SongRow',options instanceof SongRow?options:undefined);
    const v = options instanceof SongRow ? options : completeDefaults(authoringOptions(options, 'SongRow', ['tracks','bookmarkColor']),canonicalDefaults<Required<SongRowOptions>>(`song/${this.schema.version}/default`,['rows',0]));
    if (!v.tracks || typeof v.tracks !== 'object' || Array.isArray(v.tracks) ||
        Reflect.ownKeys(v.tracks).length !== collectionSizes.SongRow.tracks ||
        Array.from({length:collectionSizes.SongRow.tracks}, (_,i)=>i+1).some(n=>!Object.prototype.hasOwnProperty.call(v.tracks,n)))
      throw validationError('SongRow.tracks', 'an object with exactly the eight own keys 1 through 8');
    this.tracks = Object.freeze(Object.fromEntries(Object.entries(v.tracks).map(([key,value])=> {
      try { if(value===undefined) throw validationError('SongRowTrack','a present track options object');return [key,new SongRowTrack(value as SongRowTrackOptions)]; }
      catch(error) {
        if (error instanceof M8ValidationError) throw rebaseValidationError(error, `SongRow.tracks[${key}]`);
        throw error;
      }
    }))) as SongRowTracks;
    this.#color = options instanceof SongRow ? immutableSnapshot(options.bookmarkColor) : v.bookmarkColor === null ? null : bookmarkColorInput(v.bookmarkColor);
    rowStates.set(this, ()=> {
      const cells = Object.values(this.tracks), flags = cells.map(cell=>cell.bookmarked);
      return {tracks: cells.map(cell=>cell.chain), bookmarks:{tracks:flags,trackMask:flags.reduce((mask,on,i)=>mask|(on?1<<i:0),0)},bookmarkColor:this.#color};
    });
    if((this.#color!==null)!==Boolean(schemaEntry(this.schema).capabilities.rowColors)) throw validationError('SongRow.bookmarkColor','a value compatible with the selected row-color capability');
    exposeAccessors(this, ['bookmarkColor']); Object.freeze(this);
    registerDomainInstance(this, SongRow.prototype);
  }
  /** Resolve a numeric code, canonical ID or exact M8 label. Unknown numeric bytes remain identifiable. */
  static resolveBookmarkColor(input: number | string): EnumValue<typeof catalogs.song_6_6_2_row_bookmark_color_value> {
    return resolveEnum(catalogs.song_6_6_2_row_bookmark_color_value, input, validationAt('SongRow.resolveBookmarkColor'));
  }
  /** Row bookmark color; code 00 disables it. Null means unsupported by the source layout.
   * @remarks Reading and cloning preserve unknown codes. Assignment accepts only valid catalog choices.
   * @throws {@link M8ValidationError} for invalid colors or assignment on a layout without row colors.
   */
  get bookmarkColor(): SongRowState['bookmarkColor'] { return this.#color; }
  set bookmarkColor(value: number | NonNullable<SongRowState['bookmarkColor']>) {
    if (this.#color === null) throw validationError('SongRow.bookmarkColor', 'a source layout supporting row bookmark colors');
    this.#color = bookmarkColorInput(value);
  }
  /** Independently copy tracks and color without changing stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): SongRow { requireDomainInstance(this, SongRow.prototype, validationAt('SongRow.clone')); return new SongRow(this); }
  /** @internal */
  [cloneDomain](): SongRow { return this.clone(); }
  /** @internal Preserve unknown colors through internal hydration only. */
  static [hydrateSongRow](values: SongRowState, schema: SchemaOptions): SongRow {
    const v = validated('SongRow', values);
    const row = new SongRow({tracks:Object.fromEntries(v.tracks.map((chain,i)=>[i+1,{chain,bookmarked:v.bookmarks.tracks[i]!}])) as SongRowOptions['tracks'],bookmarkColor: schemaEntry(selectSchema('songRow',schema,'SongRow')).capabilities.rowColors ? 0 : null},schema);
    row.#color = immutableSnapshot(v.bookmarkColor); return row;
  }
}
/** @internal Reader bridge for parsed rows. */
export function songRowFromValues(values: SongRowState, schema: SchemaOptions): SongRow { return SongRow[hydrateSongRow](values,schema); }
/** Clock and transport constructor inputs. @category MIDI */
export interface MIDISyncParametersOptions {
  /** Clock enabled. */ readonly clock?: boolean;
  /** Known transport code; use resolveTransport to look up names. */ readonly transport?: number;
}
/** MIDI recording constructor inputs. @category MIDI */
export interface MIDIRecordingParametersOptions {
  /** Decimal channel code 0–16. OFF-to-zero is inferred, not byte-verified. */ readonly noteChannel?: number;
  /** Record incoming velocity. */ readonly velocity?: boolean;
  /** Known recording delay/kill code. */ readonly delayKill?: number;
}
/** Input routing for one M8 track. @category MIDI */
export interface MIDITrackInputParametersOptions {
  /** Decimal channel 0–16; zero is displayed as 00, not assigned an OFF label. */ readonly channel: number;
  /** Instrument index 00–7F. */ readonly instrument?: number;
}
/** Fixed MIDI input entries addressed by M8 track number 1–8. @category MIDI */
export type MIDITrackInputs = {readonly [track in SongTrackNumber]: MIDITrackInputParameters};
/** Optional MIDI settings overrides; defaults match the M8. Enum objects and storage wrappers are not authoring inputs. @category MIDI */
export interface MIDISettingsOptions {
  /** Incoming sync settings. */ readonly syncIn?: MIDISyncParametersOptions | MIDISyncParameters;
  /** Outgoing sync settings. */ readonly syncOut?: MIDISyncParametersOptions | MIDISyncParameters;
  /** Recording settings. */ readonly recording?: MIDIRecordingParametersOptions | MIDIRecordingParameters;
  /** Known control-map channel code: OFF, 1–16 or ALL. */ readonly controlMapChannel?: number;
  /** Decimal channel code 0–16. OFF-to-zero remains inferred. */ readonly songRowCueChannel?: number;
  /** Owned input mode, program-change and per-track routing. */ readonly input?: MIDIInputParametersOptions | MIDIInputParameters;
}
/** @internal */ export type MIDISettingsState = S['project']['midi'];
/** @internal */ export type MIDISyncParametersState = MIDISettingsState['syncIn'];
/** @internal */ export type MIDIRecordingParametersState = MIDISettingsState['recording'];
/** @internal */ export type MIDITrackInputParametersState = MIDISettingsState['trackInput'][number];
function midiAuthoringRange(value: number, maximum: number, path: string): void {
  if(!Number.isInteger(value)||value<0||value>maximum) throw validationError(path,`an integer from 0 through ${maximum}`);
}
function midiBoolean(value: unknown,path: string): void {
  if(typeof value!=='boolean') throw validationError(path,'a boolean');
}
const midiSyncInstances=new WeakSet<object>();
/** Owned, editable clock and transport settings. @category MIDI */
export class MIDISyncParameters extends DomainObject {
  #clock: MIDISyncParametersState['clock'];
  #transport: MIDISyncParametersState['transport'];
  /** Read-only clock state; unknown stored values persist until explicitly enabled or disabled. */
  get clock(): MIDISyncParametersState['clock'] { return this.#clock; }
  /** Enable clock without changing transport. Repeated calls keep it enabled. */
  enableClock(): void { this.#clock=true; }
  /** Disable clock without changing transport. Repeated calls keep it disabled. */
  disableClock(): void { this.#clock=false; }
  /** Named transport choice. Assign known numeric codes 0–2; resolve labels with resolveTransport.
   * Unknown stored codes survive reading and cloning, but cannot be newly assigned.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get transport(): MIDISyncParametersState['transport'] { return this.#transport; }
  set transport(value: number) {
    if(typeof value!=='number') throw validationError('MIDISyncParameters.transport','a numeric transport code');
    const transport=atValidationPath('MIDISyncParameters.transport', () => MIDISyncParameters.resolveTransport(value));
    requireKnownEnum(transport,'MIDISyncParameters.transport');this.#transport=transport;
  }
  /** Resolve a numeric code, canonical ID or exact label; unknown bytes remain unlabeled. */
  static resolveTransport(input: number | string): MIDISyncParametersState['transport'] { return resolveEnum(catalogs.project_6_5_0_sync_transport,input,validationAt('MIDISyncParameters.resolveTransport')); }
  /** Validate numeric/boolean options.
   * @remarks Independently copy stored settings, including unknown values.
   */ constructor(options?: MIDISyncParametersOptions);
  /** Independently copy stored settings, including unknown values. */ constructor(options: MIDISyncParameters);
  constructor(options: MIDISyncParametersOptions | MIDISyncParameters = {}) {
    assertDomainInput(options, 'MIDISyncParameters');
    super();const copy=options instanceof MIDISyncParameters,preserve=copy||preservesEnums(options);
    let v=copy ? {clock:options.clock,transport:options.transport.value} : authoringOptions(options,'MIDISyncParameters',['clock','transport']);
    if(!preserve) v=completeDefaults(v,canonicalDefaults<Required<MIDISyncParametersOptions>>('song/6.5.0/default',['midiSettings', 'syncIn']));
    if(typeof v.transport!=='number') throw validationError('MIDISyncParameters.transport','a numeric transport code');
    const transport=atValidationPath('MIDISyncParameters.transport', () => MIDISyncParameters.resolveTransport(v.transport as number));
    if(!preserve){midiBoolean(v.clock,'MIDISyncParameters.clock');requireKnownEnum(transport,'MIDISyncParameters.transport');}
    const state=validated('MIDISyncParameters',{clock:v.clock,transport}) as MIDISyncParametersState;
    this.#clock=immutableSnapshot(state.clock);this.#transport=immutableSnapshot(state.transport);
    midiSyncInstances.add(this);
    exposeAccessors(this,['clock','transport']);Object.freeze(this);
    registerDomainInstance(this, MIDISyncParameters.prototype);
  }
  /** Independent lossless copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MIDISyncParameters { requireDomainInstance(this, MIDISyncParameters.prototype, validationAt('MIDISyncParameters.clone')); return new MIDISyncParameters(this); }
  /** @internal */ [cloneDomain](): MIDISyncParameters { return this.clone(); }
}
const midiRecordingInstances=new WeakSet<object>();
/** Owned, editable recording controls. @category MIDI */
export class MIDIRecordingParameters extends DomainObject {
  #noteChannel: number;
  #velocity: MIDIRecordingParametersState['velocity'];
  #delayKill: MIDIRecordingParametersState['delayKill'];
  /** Numeric channel code, integer 0–16. Zero-as-OFF remains inferred; no OFF label is added.
   * Stored outliers survive reading and cloning, but cannot be newly assigned.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get noteChannel(): number { return this.#noteChannel; }
  set noteChannel(value: number) { midiAuthoringRange(value,16,'MIDIRecordingParameters.noteChannel');this.#noteChannel=value; }
  /** Read-only velocity-recording state; unknown stored values persist until explicitly changed. */
  get velocity(): MIDIRecordingParametersState['velocity'] { return this.#velocity; }
  /** Enable velocity recording without changing other controls. Repeated calls keep it enabled. */
  enableVelocity(): void { this.#velocity=true; }
  /** Disable velocity recording without changing other controls. Repeated calls keep it disabled. */
  disableVelocity(): void { this.#velocity=false; }
  /** Named delay/kill choice. Assign known numeric codes 0–3, resolving labels with resolveDelayKill.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get delayKill(): MIDIRecordingParametersState['delayKill'] { return this.#delayKill; }
  set delayKill(value: number) {
    if(typeof value!=='number') throw validationError('MIDIRecordingParameters.delayKill','a numeric delay/kill code');
    const choice=atValidationPath('MIDIRecordingParameters.delayKill', () => MIDIRecordingParameters.resolveDelayKill(value));
    requireKnownEnum(choice,'MIDIRecordingParameters.delayKill');this.#delayKill=choice;
  }
  /** Resolve a numeric code, canonical ID or exact label without editing. */
  static resolveDelayKill(input: number | string): MIDIRecordingParametersState['delayKill'] { return resolveEnum(catalogs.project_6_5_0_record_delay_kill,input,validationAt('MIDIRecordingParameters.resolveDelayKill')); }
  /** Validate complete numeric/boolean options.
   * @remarks Independently copy all stored values.
   */ constructor(options?: MIDIRecordingParametersOptions);
  /** Independently copy all stored values. */ constructor(options: MIDIRecordingParameters);
  constructor(options: MIDIRecordingParametersOptions | MIDIRecordingParameters = {}) {
    assertDomainInput(options, 'MIDIRecordingParameters');
    super();const copy=options instanceof MIDIRecordingParameters,preserve=copy||preservesEnums(options);
    let v=copy?{noteChannel:options.noteChannel,velocity:options.velocity,delayKill:options.delayKill.value}:authoringOptions(options,'MIDIRecordingParameters',['noteChannel','velocity','delayKill']);
    if(!preserve) v=completeDefaults(v,canonicalDefaults<Required<MIDIRecordingParametersOptions>>('song/6.5.0/default',['midiSettings', 'recording']));
    if(typeof v.delayKill!=='number') throw validationError('MIDIRecordingParameters.delayKill','a numeric delay/kill code');
    const delayKill=atValidationPath('MIDIRecordingParameters.delayKill', () => MIDIRecordingParameters.resolveDelayKill(v.delayKill as number));
    const state=validated('MIDIRecordingParameters',{noteChannel:v.noteChannel,velocity:v.velocity,delayKill});
    if(!preserve){midiAuthoringRange(state.noteChannel as number,16,'MIDIRecordingParameters.noteChannel');midiBoolean(v.velocity,'MIDIRecordingParameters.velocity');requireKnownEnum(delayKill,'MIDIRecordingParameters.delayKill');}
    this.#noteChannel=state.noteChannel as number;
    this.#velocity=immutableSnapshot(state.velocity) as MIDIRecordingParametersState['velocity'];
    this.#delayKill=immutableSnapshot(state.delayKill);
    midiRecordingInstances.add(this);
    exposeAccessors(this,['noteChannel','velocity','delayKill']);Object.freeze(this);
    registerDomainInstance(this, MIDIRecordingParameters.prototype);
  }
  /** Independent lossless copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MIDIRecordingParameters { requireDomainInstance(this, MIDIRecordingParameters.prototype, validationAt('MIDIRecordingParameters.clone')); return new MIDIRecordingParameters(this); }
  /** @internal */ [cloneDomain](): MIDIRecordingParameters { return this.clone(); }
}
/** Owned, editable routing for one numbered track. @category MIDI */
export class MIDITrackInputParameters extends DomainObject {
  #channel: number;
  #instrument: number;
  /** Decimal channel 0–16; zero is 00, not OFF. Invalid edits leave state unchanged. */
  get channel(): number { return this.#channel; }
  set channel(value: number) { midiAuthoringRange(value,16,'MIDITrackInputParameters.channel');this.#channel=value; }
  /** Instrument index 0–127. Invalid edits leave state unchanged. */
  get instrument(): number { return this.#instrument; }
  set instrument(value: number) { midiAuthoringRange(value,collectionSizes.Song.instruments-1,'MIDITrackInputParameters.instrument');this.#instrument=value; }
  /** Validate channels 0–16 and instruments 0–127, or copy existing values losslessly. */
  constructor(options: MIDITrackInputParametersOptions) {
    assertDomainInput(options, 'MIDITrackInputParameters');
    super();const preserve=options instanceof MIDITrackInputParameters||preservesEnums(options);
    const input=authoringOptions(options,'MIDITrackInputParameters',['channel','instrument']);
    if(!preserve && input.instrument===undefined) input.instrument=canonicalDefaults<number>('song/6.5.0/default',['midiSettings','input','tracks','1','instrument']);
    const v=validated('MIDITrackInputParameters',input) as unknown as MIDITrackInputParametersState;
    if(!preserve){midiAuthoringRange(v.channel,16,'MIDITrackInputParameters.channel');midiAuthoringRange(v.instrument,collectionSizes.Song.instruments-1,'MIDITrackInputParameters.instrument');}
    this.#channel=v.channel;this.#instrument=v.instrument;
    exposeAccessors(this,['channel','instrument']);Object.freeze(this);
    registerDomainInstance(this, MIDITrackInputParameters.prototype);
  }
  /** Independent lossless copy.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MIDITrackInputParameters { requireDomainInstance(this, MIDITrackInputParameters.prototype, validationAt('MIDITrackInputParameters.clone')); return new MIDITrackInputParameters(this); }
  /** @internal */ [cloneDomain](): MIDITrackInputParameters { return this.clone(); }
}
/** Constructor inputs for MIDI input controls. @category MIDI */
export interface MIDIInputParametersOptions {
  /** Exactly the eight own track keys 1–8, independently copied. */ readonly tracks?: {readonly [track in SongTrackNumber]: Partial<MIDITrackInputParametersOptions> | MIDITrackInputParameters | MIDITrackInputParameters};
  /** Allow incoming program changes. */ readonly programChange?: boolean;
  /** Known input mode code; use resolveMode for labels. */ readonly mode?: number;
}
/** @internal */
export interface MIDIInputParametersState {
  readonly tracks: MIDITrackInputs;
  readonly programChange: MIDISettingsState['programChange'];
  readonly mode: MIDISettingsState['mode'];
}
const midiInputInstances=new WeakSet<object>();
/** Owned MIDI input controls with fixed tracks 1–8. @category MIDI */
export class MIDIInputParameters extends DomainObject {
  /** Track entries cannot be added, removed or replaced; their routing fields are editable. */
  declare readonly tracks: MIDITrackInputs;
  #programChange: MIDISettingsState['programChange'];
  #mode: MIDISettingsState['mode'];
  /** Read-only toggle, preserving unknown stored values until explicitly changed. */
  get programChange(): MIDISettingsState['programChange'] { return this.#programChange; }
  /** Enable program changes without modifying routing or mode. */
  enableProgramChange(): void { this.#programChange=true; }
  /** Disable program changes without modifying routing or mode. */
  disableProgramChange(): void { this.#programChange=false; }
  /** Named mode. Assign known numeric codes 0–2; invalid edits leave state unchanged. */
  get mode(): MIDISettingsState['mode'] { return this.#mode; }
  set mode(value: number) {
    if(typeof value!=='number') throw validationError('MIDIInputParameters.mode','a numeric choice code');
    const mode=atValidationPath('MIDIInputParameters.mode', () => MIDIInputParameters.resolveMode(value));requireKnownEnum(mode,'MIDIInputParameters.mode');this.#mode=mode;
  }
  /** Resolve a numeric code, canonical ID or exact label; unknown bytes remain unlabeled. */
  static resolveMode(input: number | string): MIDISettingsState['mode'] { return resolveEnum(catalogs.project_6_5_0_input_mode,input,validationAt('MIDIInputParameters.resolveMode')); }
  /** Validate and independently own complete input settings.
   * @remarks Copy existing settings losslessly, including stored outliers.
   */ constructor(options?: MIDIInputParametersOptions);
  /** Copy existing settings losslessly, including stored outliers. */ constructor(options: MIDIInputParameters);
  constructor(options: MIDIInputParametersOptions | MIDIInputParameters = {}) {
    assertDomainInput(options, 'MIDIInputParameters');
    super();const copy=options instanceof MIDIInputParameters,preserve=copy||preservesEnums(options);
    let v=copy?{tracks:options.tracks,programChange:options.programChange,mode:options.mode.value}:authoringOptions(options,'MIDIInputParameters',['tracks','programChange','mode']);
    if(!preserve) v=completeDefaults(v,canonicalDefaults<Required<MIDIInputParametersOptions>>('song/6.5.0/default',['midiSettings', 'input']));
    const keys=Array.from({length:collectionSizes.MIDISettings.trackInput},(_,i)=>String(i+1));
    if(!v.tracks||typeof v.tracks!=='object'||Array.isArray(v.tracks)||Reflect.ownKeys(v.tracks).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(v.tracks,k)))
      throw validationError('MIDIInputParameters.tracks','exactly the eight own property keys 1–8');
    // Keys are validated above; each child constructor validates and captures its input.
    const inputs=v.tracks as Record<string, MIDITrackInputParametersOptions>;
    const tracks=Object.fromEntries(keys.map(k=>[k,atValidationPath(validationAt('MIDIInputParameters','tracks',Number(k)), () => new MIDITrackInputParameters(preserve || inputs[k] instanceof MIDITrackInputParameters ? inputs[k] as MIDITrackInputParametersOptions : completeDefaults(authoringOptions(inputs[k], 'MIDITrackInputParameters', ['channel','instrument']),canonicalDefaults<Required<MIDITrackInputParametersOptions>>('song/6.5.0/default',['midiSettings','input','tracks',k]))))])) as MIDITrackInputs;
    if(typeof v.mode!=='number') throw validationError('MIDIInputParameters.mode','a numeric choice code');
    const mode=atValidationPath('MIDIInputParameters.mode', () => MIDIInputParameters.resolveMode(v.mode as number));
    if(!preserve){requireKnownEnum(mode,'MIDIInputParameters.mode');midiBoolean(v.programChange,'MIDIInputParameters.programChange');}
    validateConstructor('MIDIInputParameters',{tracks,mode,programChange:v.programChange});
    this.#mode=mode;this.#programChange=immutableSnapshot(v.programChange) as MIDISettingsState['programChange'];
    midiInputInstances.add(this);
    exposeAccessors(this,['mode','programChange']);initialize(this,{tracks});
    registerDomainInstance(this, MIDIInputParameters.prototype);
  }
  /** Independent copy retaining stored outliers.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MIDIInputParameters { requireDomainInstance(this, MIDIInputParameters.prototype, validationAt('MIDIInputParameters.clone')); return new MIDIInputParameters(this); }
  /** @internal */ [cloneDomain](): MIDIInputParameters { return this.clone(); }
}
const midiSettingsInstances=new WeakSet<object>();
/** Mapped MIDI settings with owned controls and fixed track-number addressing. @category MIDI */
export class MIDISettings extends DomainObject {
  #syncIn: MIDISyncParameters;
  /** Owned incoming clock/transport controls. Assignment independently copies a
   * MIDISyncParameters instance, preserving unknown stored values. Retained old
   * references remain detached; other settings and mappings are unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get syncIn(): MIDISyncParameters { return this.#syncIn; }
  set syncIn(value: MIDISyncParameters) {
    if(!midiSyncInstances.has(value)) throw validationError('MIDISettings.syncIn','a MIDISyncParameters instance');
    this.#syncIn=new MIDISyncParameters(value);
  }
  #syncOut: MIDISyncParameters;
  /** Owned outgoing clock/transport controls. Assignment independently copies a
   * MIDISyncParameters instance, preserving unknown stored values. Retained old
   * references remain detached; other settings and mappings are unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get syncOut(): MIDISyncParameters { return this.#syncOut; }
  set syncOut(value: MIDISyncParameters) {
    if(!midiSyncInstances.has(value)) throw validationError('MIDISettings.syncOut','a MIDISyncParameters instance');
    this.#syncOut=new MIDISyncParameters(value);
  }
  #recording: MIDIRecordingParameters;
  /** Owned recording controls. Assignment independently copies a MIDIRecordingParameters
   * instance, preserving stored outliers and unknown choices. Retained old references
   * remain detached; other settings and MIDI mappings are unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get recording(): MIDIRecordingParameters { return this.#recording; }
  set recording(value: MIDIRecordingParameters) {
    if(!midiRecordingInstances.has(value)) throw validationError('MIDISettings.recording','a MIDIRecordingParameters instance');
    this.#recording=new MIDIRecordingParameters(value);
  }
  #controlMapChannel: MIDISettingsState['controlMapChannel'];
  #songRowCueChannel: number;
  /** Named control-map channel: OFF (0), channels 1–16, or ALL (17).
   * Assign known numeric codes; resolve labels with resolveControlMapChannel.
   * Unknown stored codes survive reading and cloning.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get controlMapChannel(): MIDISettingsState['controlMapChannel'] { return this.#controlMapChannel; }
  set controlMapChannel(value: number) {
    if(typeof value!=='number') throw validationError('MIDISettings.controlMapChannel','a numeric choice code');
    const choice=atValidationPath('MIDISettings.controlMapChannel', () => MIDISettings.resolveControlMapChannel(value));
    requireKnownEnum(choice,'MIDISettings.controlMapChannel');this.#controlMapChannel=choice;
  }
  /** Numeric cue channel, integer 0–16. Zero-as-OFF remains inferred; no OFF label is added.
   * Stored outliers survive reading and cloning, but cannot be newly assigned.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get songRowCueChannel(): number { return this.#songRowCueChannel; }
  set songRowCueChannel(value: number) { midiAuthoringRange(value,16,'MIDISettings.songRowCueChannel');this.#songRowCueChannel=value; }
  #input: MIDIInputParameters;
  /** Owned MIDI input controls. Assignment independently copies a MIDIInputParameters
   * instance and all eight tracks, preserving stored outliers and unknown choices.
   * Retained old references remain detached. Instrument indices remain references
   * in this Song; no instruments are imported or remapped.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get input(): MIDIInputParameters { return this.#input; }
  set input(value: MIDIInputParameters) {
    if(!midiInputInstances.has(value)) throw validationError('MIDISettings.input','a MIDIInputParameters instance');
    this.#input=new MIDIInputParameters(value);
  }
  /** Resolve control-map channel by code, canonical ID or exact label. */
  static resolveControlMapChannel(input: number | string): MIDISettingsState['controlMapChannel'] { return resolveEnum(catalogs.project_6_5_0_control_map_channel,input,validationAt('MIDISettings.resolveControlMapChannel')); }
  /** Validate complete authoring options; omitted controls use canonical M8 defaults.
   * @remarks Independently copy settings and stored outliers.
   */ constructor(options?: MIDISettingsOptions);
  /** Independently copy settings and stored outliers. */ constructor(options: MIDISettings);
  constructor(options: MIDISettingsOptions | MIDISettings = {}) {
    assertDomainInput(options, 'MIDISettings');
    super();const copy=options instanceof MIDISettings,preserve=copy||preservesEnums(options);
    let v=copy?{syncIn:options.syncIn,syncOut:options.syncOut,recording:options.recording,input:options.input,controlMapChannel:options.controlMapChannel.value,songRowCueChannel:options.songRowCueChannel}:authoringOptions(options,'MIDISettings',['syncIn','syncOut','recording','controlMapChannel','songRowCueChannel','input']) as unknown as Required<MIDISettingsOptions>;
    if(!preserve) v=completeDefaults(v,canonicalDefaults<Required<MIDISettingsOptions>>('song/6.5.0/default',['midiSettings']));
    const syncIn=atValidationPath('MIDISettings.syncIn', () => v.syncIn instanceof MIDISyncParameters?v.syncIn.clone():new MIDISyncParameters(v.syncIn));
    const syncOut=atValidationPath('MIDISettings.syncOut', () => v.syncOut instanceof MIDISyncParameters?v.syncOut.clone():new MIDISyncParameters(v.syncOut));
    const recording=atValidationPath('MIDISettings.recording', () => v.recording instanceof MIDIRecordingParameters?v.recording.clone():new MIDIRecordingParameters(v.recording));
    const input=atValidationPath('MIDISettings.input', () => v.input instanceof MIDIInputParameters?v.input.clone():new MIDIInputParameters(v.input));
    if(typeof v.controlMapChannel!=='number') throw validationError('MIDISettings.controlMapChannel','a numeric choice code');
    const controlMapChannel=atValidationPath('MIDISettings.controlMapChannel', () => MIDISettings.resolveControlMapChannel(v.controlMapChannel));
    validateConstructor('MIDISettings',{syncIn,syncOut,recording,controlMapChannel,songRowCueChannel:v.songRowCueChannel,trackInput:Object.values(input.tracks),mode:input.mode,programChange:input.programChange});
    if(!preserve){requireKnownEnum(controlMapChannel,'MIDISettings.controlMapChannel');midiAuthoringRange(v.songRowCueChannel,16,'MIDISettings.songRowCueChannel');}
    this.#controlMapChannel=controlMapChannel;this.#songRowCueChannel=v.songRowCueChannel;
    this.#syncIn=syncIn;this.#syncOut=syncOut;this.#recording=recording;this.#input=input;
    exposeAccessors(this,['syncIn','syncOut','recording','input','controlMapChannel','songRowCueChannel']);
    midiSettingsInstances.add(this);
    Object.freeze(this);
    registerDomainInstance(this, MIDISettings.prototype);
  }
  /** Independently copy all owned controls and preserve unknown values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MIDISettings { requireDomainInstance(this, MIDISettings.prototype, validationAt('MIDISettings.clone')); return new MIDISettings(this); }
  /** @internal */ [cloneDomain](): MIDISettings { return this.clone(); }
}
/** @internal Bridge from validated parsed storage, retaining unknown values. */
export function midiSettingsFromValues(values: MIDISettingsState): MIDISettings {
  const v=validated('MIDISettings',values);
  const sync=(s: MIDISyncParametersState)=>new MIDISyncParameters(preserveEnums({clock:s.clock,transport:s.transport.value}) as MIDISyncParametersOptions);
  const recording=new MIDIRecordingParameters(preserveEnums({noteChannel:v.recording.noteChannel,velocity:v.recording.velocity,delayKill:v.recording.delayKill.value}) as MIDIRecordingParametersOptions);
  const trackInput=Object.fromEntries(v.trackInput.map((t,i)=>[i+1,new MIDITrackInputParameters(preserveEnums({...t}))])) as MIDITrackInputs;
  const input=new MIDIInputParameters(preserveEnums({tracks:trackInput,programChange:v.programChange,mode:v.mode.value}) as MIDIInputParametersOptions);
  return new MIDISettings(preserveEnums({syncIn:sync(v.syncIn),syncOut:sync(v.syncOut),recording,input,songRowCueChannel:v.songRowCueChannel,controlMapChannel:v.controlMapChannel.value}) as MIDISettingsOptions);
}
/** Numeric destination inputs. Instrument indices refer to the owning Song. @category MIDI */
export interface MIDIMappingDestinationOptions {
  /** Known destination group code; use MIDIMapping.resolveGroup for names. */ readonly group: number;
  /** Instrument/EQ index; Mixer and Effects use zero. */ readonly index: number;
  /** Known parameter code in the current destination context. */ readonly parameter: number;
}
/** Ordered range endpoints; reversed and equal endpoints are valid. @category MIDI */
export interface MIDIMappingRange {
  /** First endpoint, 0–255; not required to be numerically lower. */ readonly minimum: number;
  /** Second endpoint, 0–255. */ readonly maximum: number;
}
/** Author one active MIDI mapping. Labels, raw records and live V are not inputs. @category MIDI */
export interface MIDIMappingOptions {
  /** Channel 1–16, or 17 for AL. Zero represents an unused Song slot, not an active mapping. */ readonly channel: number;
  /** CC 0–127, T:X code 128, or T:Y code 129. */ readonly control: number;
  /** Ordered endpoints; copied independently. */ readonly range: MIDIMappingRange;
  /** Destination resolved against the actual owning Song. */ readonly destination: MIDIMappingDestinationOptions;
}
/** Current destination interpretation; unknown stored values remain unlabeled. @category MIDI */
export interface MIDIMappingDestination {
  /** Destination group choice. */ readonly group: EnumValue;
  /** Original target index. */ readonly index: number;
  /** Parameter choice resolved from current Song state. */ readonly parameter: EnumValue;
  /** M8 destination text, or undefined when the context cannot resolve it. */ readonly label: string | undefined;
}
/** @internal Internal storage snapshot used only by validation and hydration. */
export type MIDIMappingState = Readable<NonNullable<S['midiMappings'][number]>>;
const mappingInputs=new WeakMap<MIDIMapping, MIDIMappingOptions>();
const mappingOwners=new WeakMap<MIDIMapping, Song>();
const songMappingSlots=new WeakMap<Song, readonly (MIDIMapping|null)[]>();
const midiControlCatalog = Object.freeze({...Object.fromEntries(Array.from({length:128},(_,i)=>[i,{id:`cc_${i}`,label:String(i).padStart(3,'0')}])),...catalogs.midi_mapping_6_5_0_touch_control});
function mappingByte(value: unknown,path: ValidationLocation): number {
  if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>255) throw validationError(path,'an integer byte from 0 through 255');
  return value;
}
function mappingOptions(input: unknown): MIDIMappingOptions {
  const v=authoringOptions(input,'MIDIMapping',['channel','control','range','destination']);
  const range=authoringOptions(v.range,'MIDIMapping.range',['minimum','maximum']);
  const destination=authoringOptions(v.destination,'MIDIMapping.destination',['group','index','parameter']);
  return {channel:mappingByte(v.channel,'MIDIMapping.channel'),control:mappingByte(v.control,'MIDIMapping.control'),
    range:{minimum:mappingByte(range.minimum,'MIDIMapping.range.minimum'),maximum:mappingByte(range.maximum,'MIDIMapping.range.maximum')},
    destination:{group:mappingByte(destination.group,'MIDIMapping.destination.group'),index:mappingByte(destination.index,'MIDIMapping.destination.index'),parameter:mappingByte(destination.parameter,'MIDIMapping.destination.parameter')}};
}
function mappingOptionsFromState(v: MIDIMappingState): MIDIMappingOptions {
  return {channel:v.channel,control:typeof v.control==='number'?v.control:v.control.value,range:v.range,
    destination:{group:v.destination.group.value,index:v.destination.index,parameter:v.destination.parameter.value}};
}
function mappingSnapshot(v: MIDIMappingOptions, instruments: readonly AnyInstrument[]): MIDIMappingState {
  const group=enumValue(catalogs.midi_mapping_6_5_0_destination_type,v.destination.group);
  const index=v.destination.index, parameter=enumValue(midiParameterCatalog(group.value,index,instruments),v.destination.parameter);
  const prefix=group.id==='instrument' && instruments[index] ? `I${display.hex(index)}` : group.id==='mixer' && index===0 ? `M${display.hex(parameter.value)}`
    : group.id==='effects' && index===0 ? `X${display.hex(parameter.value)}` : group.id==='eq' ? (enumValue(eqTargetCatalog,index).label===undefined?undefined:`Q${enumValue(eqTargetCatalog,index).label}`) : undefined;
  return {channel:v.channel,control:v.control<=127?v.control:enumValue(catalogs.midi_mapping_6_5_0_touch_control,v.control),range:v.range,
    destination:{group,index,parameter,label:prefix!==undefined && parameter.known?`${prefix}:${parameter.label}`:undefined},
    display:{channel:v.channel===17?'AL':String(v.channel).padStart(2,'0'),control:v.control<=127?String(v.control).padStart(3,'0'):enumValue(catalogs.midi_mapping_6_5_0_touch_control,v.control).label,
      range:`${display.hex(v.range.minimum)}→${display.hex(v.range.maximum)}`}};
}
// Shared initialization retains identical validation for public and Song-owned mappings.
function initializeMIDIMapping(mapping: MIDIMapping, options: MIDIMappingOptions, song: Song): void {
    const v=mappingOptions(options);
    if(!preservesEnums(options)) {
      requireKnownEnum(MIDIMapping.resolveChannel(v.channel),'MIDIMapping.channel');
      requireKnownEnum(MIDIMapping.resolveControl(v.control),'MIDIMapping.control');
      requireKnownEnum(MIDIMapping.resolveGroup(v.destination.group),'MIDIMapping.destination.group');
      requireKnownEnum(song.resolveMIDIMappingParameter(v.destination.group,v.destination.index,v.destination.parameter),'MIDIMapping.destination.parameter');
    }
    mappingInputs.set(mapping,immutableSnapshot(v));mappingOwners.set(mapping,song);
    exposeAccessors(mapping,['channel','control','range','destination']);Object.freeze(mapping);
    registerDomainInstance(mapping, MIDIMapping.prototype);
}
// Song assembly has installed its owned instruments but has not published a complete
// Song yet. Keep this path private rather than weakening the public owner boundary.
function createSongMIDIMapping(options: MIDIMappingOptions, song: Song): MIDIMapping {
  if (!songInstrumentSlots.has(song)) throw new Error('Song mapping context is not initialized');
  const mapping = Object.create(MIDIMapping.prototype) as MIDIMapping;
  initializeMIDIMapping(mapping, options, song);
  return mapping;
}
/** A mapping bound to a Song. Construct through Song.setMIDIMapping to install it.
 * @remarks Labels follow the current instrument play mode and modulator types. Cloning
 * a mapping retains its Song context; cloning a Song binds mappings to the new Song.
 * Channel, control, range and destination are editable. Song.setMIDIMapping replaces a slot.
 * @category MIDI
 */
export class MIDIMapping extends DomainObject {
  /** Validate numeric inputs against a genuine, fully constructed owning Song.
   * @throws {@link M8ValidationError} at `song` for invalid owners, including
   * forged prototypes and proxies. No owner properties are read before validation.
   */
  constructor(options: MIDIMappingOptions, song: Song) {
    assertDomainInput(options, 'MIDIMapping');
    super();
    requireDomainInstance(song, Song.prototype, 'MIDIMapping.song');
    initializeMIDIMapping(this, options, song);
  }

  /** Resolve channel code, canonical ID or exact label (including AL). */
  static resolveChannel(input: number|string): EnumValue { return resolveEnum(catalogs.midi_mapping_6_5_0_mapping_channel,input,validationAt('MIDIMapping.resolveChannel')); }
  /** Resolve ordinary CC or touch control by code, canonical ID or exact M8 label. */
  static resolveControl(input: number|string): EnumValue { return resolveEnum(midiControlCatalog,input,validationAt('MIDIMapping.resolveControl')); }
  /** Resolve destination group by code, canonical ID or exact M8 group letter. */
  static resolveGroup(input: number|string): EnumValue { return resolveEnum(catalogs.midi_mapping_6_5_0_destination_type,input,validationAt('MIDIMapping.resolveGroup')); }
  /** Resolve a numbered/global EQ target by code, canonical ID or exact M8 label. */
  static resolveEQTarget(input: number|string): EnumValue { return resolveEnum(eqTargetCatalog,input,validationAt('MIDIMapping.resolveEQTarget')); }
  /** Resolve a parameter in this mapping's current Song/group/index context. */
  resolveParameter(input: number|string): EnumValue {
    const d=mappingInputs.get(this)!.destination;
    return atValidationPath(validationAt('MIDIMapping.resolveParameter'), () => mappingOwners.get(this)!.resolveMIDIMappingParameter(d.group,d.index,input));
  }
  /** Channel choice. Assign 1–16 or 17 (AL); zero clears no slot and is rejected.
   * Unknown stored codes remain readable. Invalid edits leave state unchanged.
   */ get channel(): EnumValue { return MIDIMapping.resolveChannel(mappingInputs.get(this)!.channel); }
  set channel(value: number) {
    const channel=mappingByte(value,'MIDIMapping.channel');
    requireKnownEnum(MIDIMapping.resolveChannel(channel),'MIDIMapping.channel');
    mappingInputs.set(this,immutableSnapshot({...mappingInputs.get(this)!,channel}));
  }
  /** CC or touch control choice. Assign CC 0–127, T:X (128) or T:Y (129).
   * Invalid edits leave state unchanged; ordinary CC labels use three-digit decimal.
   */ get control(): EnumValue { return MIDIMapping.resolveControl(mappingInputs.get(this)!.control); }
  set control(value: number) {
    const control=mappingByte(value,'MIDIMapping.control');
    requireKnownEnum(MIDIMapping.resolveControl(control),'MIDIMapping.control');
    mappingInputs.set(this,immutableSnapshot({...mappingInputs.get(this)!,control}));
  }
  /** Immutable ordered endpoints. Assign both together; each is integer 0–255.
   * Reversed/equal endpoints are valid. Inputs are copied; rejected edits are atomic.
   */ get range(): MIDIMappingRange { return mappingInputs.get(this)!.range; }
  set range(value: MIDIMappingRange) {
    const input=authoringOptions(value,'MIDIMapping.range',['minimum','maximum']);
    const range={minimum:mappingByte(input.minimum,'MIDIMapping.range.minimum'),maximum:mappingByte(input.maximum,'MIDIMapping.range.maximum')};
    mappingInputs.set(this,immutableSnapshot({...mappingInputs.get(this)!,range}));
  }
  /** Recomputed interpretation using the owning Song's referenced instrument.
   * Assign numeric group, index and parameter together. Validates against the Song
   * and rejects destinations assigned to another installed mapping before mutation.
   * Channel, control and range (including stored outliers) are preserved.
   * Detached mappings and clones retain Song context and check its installed mappings;
   * editing them does not install them. Inputs are copied; failed edits are atomic.
   */ get destination(): MIDIMappingDestination { return immutableSnapshot(midiMappingStateOf(this).destination); }
  set destination(value: MIDIMappingDestinationOptions) {
    const input=authoringOptions(value,'MIDIMapping.destination',['group','index','parameter']);
    const destination={group:mappingByte(input.group,'MIDIMapping.destination.group'),
      index:mappingByte(input.index,'MIDIMapping.destination.index'),
      parameter:mappingByte(input.parameter,'MIDIMapping.destination.parameter')};
    const song=mappingOwners.get(this)!;
    requireKnownEnum(MIDIMapping.resolveGroup(destination.group),'MIDIMapping.destination.group');
    requireKnownEnum(song.resolveMIDIMappingParameter(destination.group,destination.index,destination.parameter),'MIDIMapping.destination.parameter');
    if(song.midiMappings.some(m=>m!==null && m!==this && sameMappingDestination(mappingInputs.get(m)!.destination,destination)))
      throw validationError('MIDIMapping.destination','a destination not assigned to another mapping; clear that slot first');
    mappingInputs.set(this,Object.freeze({...mappingInputs.get(this)!,destination:immutableSnapshot(destination)}));
  }
  /** Copy stored controls losslessly, retaining the same Song context.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MIDIMapping { requireDomainInstance(this, MIDIMapping.prototype, validationAt('MIDIMapping.clone')); return new MIDIMapping(preserveEnums({...mappingInputs.get(this)!}),mappingOwners.get(this)!); }
  /** @internal */ [cloneDomain](): MIDIMapping { return this.clone(); }
}
/** @internal Project to the storage validator without exposing raw records publicly. */
export function midiMappingStateOf(value: MIDIMapping): MIDIMappingState { return mappingSnapshot(mappingInputs.get(value)!,mappingOwners.get(value)!.instruments); }
function sameMappingDestination(a:MIDIMappingDestinationOptions,b:MIDIMappingDestinationOptions):boolean {return a.group===b.group && a.index===b.index && a.parameter===b.parameter;}
function mappingSlot(index: number, context: string): void {
  if(!Number.isInteger(index)||index<0||index>=collectionSizes.Song.midiMappings) throw validationError(validationAt(context, 'index'),'an integer from 0 through 127');
}
function songMappingInputs(values: unknown): readonly (MIDIMappingState|null)[] {
  if(!Array.isArray(values)||values.length!==collectionSizes.Song.midiMappings) throw validationError('Song.midiMappings','exactly 128 mapping slots');
  return Array.from(values,(v,i)=>{
    if(v===null)return null;
    try {return v instanceof MIDIMapping?midiMappingStateOf(v):mappingSnapshot(mappingOptions(v),[]);}
    catch(e) {if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Song.midiMappings[${i}]`);throw e;}
  });
}
type WithEQ<T> = T & {readonly eq: S['eqs']['mix'] | EQ};
/** Song schema selecting the ModFX type catalog; not a firmware write target. @category Mixer and Effects */
export type ModFXSchemaVersion = SchemaVersion<'song'>;
/** ModFX parameters and independently owned global EQ. @category Mixer and Effects */
export interface ModFXOptions {
  /** Known type code for the selected schema. */ readonly type?: number;
  /** depth byte. */ readonly depth?: number;
  /** frequency byte. */ readonly frequency?: number;
  /** width byte. */ readonly width?: number;
  /** reverbSend byte. */ readonly reverbSend?: number;
  /** Independently owned global EQ. */ readonly eq?: Partial<EQOptions> | EQ;
}
/** Delay parameters and independently owned global EQ. @category Mixer and Effects */
export interface DelayOptions {
  /** timeLeft byte. */ readonly timeLeft?: number;
  /** timeRight byte. */ readonly timeRight?: number;
  /** feedback byte. */ readonly feedback?: number;
  /** width byte. */ readonly width?: number;
  /** reverbSend byte. */ readonly reverbSend?: number;
  /** Independently owned global EQ. */ readonly eq?: Partial<EQOptions> | EQ;
}
/** Reverb parameters and independently owned global EQ. @category Mixer and Effects */
export interface ReverbOptions {
  /** roomSize byte. */ readonly roomSize?: number;
  /** decay byte. */ readonly decay?: number;
  /** shimmer byte. */ readonly shimmer?: number;
  /** depth byte. */ readonly depth?: number;
  /** frequency byte. */ readonly frequency?: number;
  /** width byte. */ readonly width?: number;
  /** Independently owned global EQ. */ readonly eq?: Partial<EQOptions> | EQ;
}
/** Independently owned effects; no derived display inputs. @category Mixer and Effects */
export interface EffectsOptions {
  /** ModFX settings or instance. */ readonly modFx?: ModFXOptions | ModFX;
  /** Delay settings or instance. */ readonly delay?: DelayOptions | Delay;
  /** Reverb settings or instance. */ readonly reverb?: ReverbOptions | Reverb;
}
/** Three stored send levels, each an integer byte. @category Mixer and Effects */
export interface MixerSendsParametersOptions {
  /** ModFX send. */ readonly modFx?: number;
  /** Delay send. */ readonly delay?: number;
  /** Reverb send. */ readonly reverb?: number;
}
/** Analog input authoring controls. @category Mixer and Effects */
export interface AnalogInputParametersOptions {
  /** Analog input volume, integer 0–254. */ readonly volume?: number;
  /** Dual mono volume, integer 0–254, or null for unset. */ readonly dualMonoVolume?: number | null;
  /** Independently copied analog sends. */ readonly sends?: MixerSendsParametersOptions | MixerSendsParameters;
  /** Independently copied dual mono sends, retained while unset. */ readonly dualMonoSends?: MixerSendsParametersOptions | MixerSendsParameters;
}
/** USB input authoring controls. @category Mixer and Effects */
export interface USBInputParametersOptions {
  /** USB volume, integer 0–255. FF is an ordinary level. */ readonly volume?: number;
  /** Independently copied USB sends. */ readonly sends?: MixerSendsParametersOptions | MixerSendsParameters;
}
/** Limiter settings as integer bytes. @category Mixer and Effects */
export interface MixerLimiterParametersOptions {
  /** Limiter amount. */ readonly amount?: number;
  /** Attack. */ readonly attack?: number;
  /** Release. */ readonly release?: number;
}
/** DJ filter inputs; labels are derived from the numeric type. @category Mixer and Effects */
export interface MixerDJFilterParametersOptions {
  /** Known DJ filter type code. */ readonly type?: number;
  /** Cutoff byte. */ readonly cutoff?: number;
  /** Resonance byte. */ readonly resonance?: number;
}
/** OTT amount, timing and color. @category Mixer and Effects */
export interface MixerOTTParametersOptions {
  /** Amount byte. */ readonly amount?: number;
  /** Time byte. */ readonly time?: number;
  /** Color byte. */ readonly color?: number;
}
/** @internal */
export type MixerSendsParametersState = MixerState['sends'];
/** @internal */
export type MixerInputParametersState = MixerState['inputs']['analog'];
/** @internal */
export type MixerLimiterParametersState = MixerState['limiter'];
/** @internal */
export type MixerDJFilterParametersState = MixerState['djFilter'];
/** @internal */
export type MixerOTTParametersState = Required<MixerOTTParametersOptions>;
function mixerByte(value: unknown, path: string, publicPath: string): number {
  const rule=validationRules.Mixer![path];
  if(typeof value!=='number' || !Number.isInteger(value) || value<rule.min || value>rule.max)
    throw validationError(publicPath,`an integer from ${rule.min} through ${rule.max}`);
  return value;
}
function mixerSendsDisplay(v: Required<MixerSendsParametersOptions>) {
  return {modFx:display.hex(v.modFx),delay:display.hex(v.delay),reverb:display.hex(v.reverb)};
}
const mixerSendsInstances=new WeakSet<object>();
/** Independently owned, editable Mixer send levels. @category Mixer and Effects */
export class MixerSendsParameters extends DomainObject {
  #modFx: number;
  #delay: number;
  #reverb: number;
  /** ModFX send, integer 0–255. Invalid assignments leave state unchanged. */
  get modFx(): number { return this.#modFx; }
  set modFx(value: number) { this.#modFx=mixerByte(value,'sends.modFx','MixerSendsParameters.modFx'); }
  /** Delay send, integer 0–255. Invalid assignments leave state unchanged. */
  get delay(): number { return this.#delay; }
  set delay(value: number) { this.#delay=mixerByte(value,'sends.delay','MixerSendsParameters.delay'); }
  /** Reverb send, integer 0–255. Invalid assignments leave state unchanged. */
  get reverb(): number { return this.#reverb; }
  set reverb(value: number) { this.#reverb=mixerByte(value,'sends.reverb','MixerSendsParameters.reverb'); }
  /** Validate numeric options or independently copy existing sends. */
  constructor(options: MixerSendsParametersOptions = {}) {
    assertDomainInput(options, 'MixerSendsParameters');
    super();
    let v=authoringOptions(options,'MixerSendsParameters',['modFx','delay','reverb']);
    if(!(options instanceof MixerSendsParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerSendsParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'sends']));
    this.#modFx=mixerByte(v.modFx,'sends.modFx','MixerSendsParameters.modFx');
    this.#delay=mixerByte(v.delay,'sends.delay','MixerSendsParameters.delay');
    this.#reverb=mixerByte(v.reverb,'sends.reverb','MixerSendsParameters.reverb');
    mixerSendsInstances.add(this);
    exposeAccessors(this,['modFx','delay','reverb']); Object.freeze(this);
    registerDomainInstance(this, MixerSendsParameters.prototype);
  }
  /** Independent copy of all stored levels, including hidden sends.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MixerSendsParameters { requireDomainInstance(this, MixerSendsParameters.prototype, validationAt('MixerSendsParameters.clone')); return new MixerSendsParameters(this); }
  /** @internal */ [cloneDomain](): MixerSendsParameters { return this.clone(); }
}
/** @internal Numeric input state used by constructor validation. */
export interface AnalogInputParametersState {
  readonly volume: number;
  readonly dualMonoVolume: number | null;
  readonly sends: MixerSendsParametersState;
  readonly dualMonoSends: MixerSendsParametersState;
}
/** @internal Numeric input state used by constructor validation. */
export type USBInputParametersState = Pick<MixerInputParametersState, 'volume' | 'sends'>;
function analogVolume(value: unknown, path: string, nullable=false): number | null {
  if(nullable && value===null) return null;
  if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>254)
    throw validationError(path,`an integer from 0 through 254${nullable?', or null for unset':''}`);
  return value;
}
const analogInputInstances=new WeakSet<object>();
const usbInputInstances=new WeakSet<object>();
/** Analog input and optional dual mono controls with independent sends.
 * @category Mixer and Effects
 */
export class AnalogInputParameters extends DomainObject {
  #volume: number;
  #dualMonoVolume: number | null;
  #sends: MixerSendsParameters;
  /** Analog sends. Assign a MixerSendsParameters instance to
   * install an independent copy of all levels. Old references stay detached;
   * volumes and other sends remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get sends(): MixerSendsParameters { return this.#sends; }
  set sends(value: MixerSendsParameters) {
    if(!mixerSendsInstances.has(value)) throw validationError('AnalogInputParameters.sends','a MixerSendsParameters instance');
    this.#sends=new MixerSendsParameters(value);
  }
  #dualMonoSends: MixerSendsParameters;
  /** Dual mono sends, replaceable even while hidden without enabling dual mono. Assign a MixerSendsParameters instance to
   * install an independent copy of all levels. Old references stay detached;
   * volumes and other sends remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get dualMonoSends(): MixerSendsParameters { return this.#dualMonoSends; }
  set dualMonoSends(value: MixerSendsParameters) {
    if(!mixerSendsInstances.has(value)) throw validationError('AnalogInputParameters.dualMonoSends','a MixerSendsParameters instance');
    this.#dualMonoSends=new MixerSendsParameters(value);
  }
  /** Construct validated controls or copy an existing instance losslessly. */
  constructor(options: AnalogInputParametersOptions | AnalogInputParameters = {}) {
    assertDomainInput(options, 'AnalogInputParameters');
    if(options instanceof DomainObject && !(options instanceof AnalogInputParameters))throw validationError('AnalogInputParameters','matching parameter options or instance');
    super();
    const preserve=options instanceof AnalogInputParameters || preservesEnums(options);
    let v=options instanceof AnalogInputParameters ? options : authoringOptions(options,'AnalogInputParameters',['volume','dualMonoVolume','sends','dualMonoSends']) as unknown as Required<AnalogInputParametersOptions>;
    if(!(options instanceof AnalogInputParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<AnalogInputParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'inputs', 'analog']));
    this.#volume=preserve ? mixerByte(v.volume,'inputs.analog.volume','AnalogInputParameters.volume') : analogVolume(v.volume,'AnalogInputParameters.volume')!;
    this.#dualMonoVolume=analogVolume(v.dualMonoVolume,'AnalogInputParameters.dualMonoVolume',true);
    this.#sends=atValidationPath('AnalogInputParameters.sends', () => new MixerSendsParameters(v.sends instanceof MixerSendsParameters ? v.sends : completeDefaults(authoringOptions(v.sends,'MixerSendsParameters',['modFx','delay','reverb']),canonicalDefaults<Required<MixerSendsParametersOptions>>('song/6.5.0/default',['mixer', 'inputs', 'analog', 'sends']))));this.#dualMonoSends=atValidationPath('AnalogInputParameters.dualMonoSends', () => new MixerSendsParameters(v.dualMonoSends instanceof MixerSendsParameters ? v.dualMonoSends : completeDefaults(authoringOptions(v.dualMonoSends,'MixerSendsParameters',['modFx','delay','reverb']),canonicalDefaults<Required<MixerSendsParametersOptions>>('song/6.5.0/default',['mixer', 'inputs', 'analog', 'dualMonoSends']))));
    analogInputInstances.add(this);
    exposeAccessors(this,['volume','dualMonoVolume','dualMonoSendsVisible','sends','dualMonoSends']);Object.freeze(this);
    registerDomainInstance(this, AnalogInputParameters.prototype);
  }
  /** Analog volume 0–254. Reads/copies may retain stored FF; new assignments reject it. */
  get volume(): number { return this.#volume; }
  set volume(value: number) { this.#volume=analogVolume(value,'AnalogInputParameters.volume')!; }
  /** Dual mono volume 0–254, or null for unset. Unsetting preserves all sends. */
  get dualMonoVolume(): number | null { return this.#dualMonoVolume; }
  set dualMonoVolume(value: number | null) { this.#dualMonoVolume=analogVolume(value,'AnalogInputParameters.dualMonoVolume',true); }
  /** Whether M8 shows the dual-mono send column. Unset volume hides it;
   * zero is visible. Stored sends remain accessible and editable while hidden.
   */
  get dualMonoSendsVisible(): boolean { return this.dualMonoVolume !== null; }
  /** Independent copy preserving stored analog outliers and hidden sends.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): AnalogInputParameters { requireDomainInstance(this, AnalogInputParameters.prototype, validationAt('AnalogInputParameters.clone')); return new AnalogInputParameters(this); }
  /** @internal */ [cloneDomain](): AnalogInputParameters { return this.clone(); }
}
/** USB volume and independently owned sends. @category Mixer and Effects */
export class USBInputParameters extends DomainObject {
  #volume: number;
  #sends: MixerSendsParameters;
  /** USB sends. Assign a MixerSendsParameters instance to
   * install an independent copy of all levels. Old references stay detached;
   * volumes and other sends remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get sends(): MixerSendsParameters { return this.#sends; }
  set sends(value: MixerSendsParameters) {
    if(!mixerSendsInstances.has(value)) throw validationError('USBInputParameters.sends','a MixerSendsParameters instance');
    this.#sends=new MixerSendsParameters(value);
  }
  /** Construct validated controls or independently copy an existing instance. */
  constructor(options: USBInputParametersOptions | USBInputParameters = {}) {
    assertDomainInput(options, 'USBInputParameters');
    if(options instanceof DomainObject && !(options instanceof USBInputParameters))throw validationError('USBInputParameters','matching parameter options or instance');
    super();
    let v=options instanceof USBInputParameters ? options : authoringOptions(options,'USBInputParameters',['volume','sends']) as unknown as Required<USBInputParametersOptions>;
    if(!(options instanceof USBInputParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<USBInputParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'inputs', 'usb']));
    this.#volume=mixerByte(v.volume,'inputs.usb.volume','USBInputParameters.volume');
    this.#sends=atValidationPath('USBInputParameters.sends', () => new MixerSendsParameters(v.sends instanceof MixerSendsParameters ? v.sends : completeDefaults(authoringOptions(v.sends,'MixerSendsParameters',['modFx','delay','reverb']),canonicalDefaults<Required<MixerSendsParametersOptions>>('song/6.5.0/default',['mixer', 'inputs', 'usb', 'sends']))));
    usbInputInstances.add(this);
    exposeAccessors(this,['volume','sends']);Object.freeze(this);
    registerDomainInstance(this, USBInputParameters.prototype);
  }
  /** USB volume 0–255; null is invalid and FF is a normal level. */
  get volume(): number { return this.#volume; }
  set volume(value: number) { this.#volume=mixerByte(value,'inputs.usb.volume','USBInputParameters.volume'); }
  /** Independent copy of the current volume and sends.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): USBInputParameters { requireDomainInstance(this, USBInputParameters.prototype, validationAt('USBInputParameters.clone')); return new USBInputParameters(this); }
  /** @internal */ [cloneDomain](): USBInputParameters { return this.clone(); }
}
function mixerInputState(inputs: {readonly analog: AnalogInputParameters; readonly usb: USBInputParameters}): MixerState['inputs'] {
  const a=inputs.analog,u=inputs.usb,visible=a.dualMonoSendsVisible;
  return {analog:{volume:a.volume,sends:a.sends,display:{volume:display.hex(a.volume),sendsVisible:true,sends:mixerSendsDisplay(a.sends)}},
    analogDualMono:{volume:a.dualMonoVolume??255,sends:a.dualMonoSends,display:{volume:visible?display.hex(a.dualMonoVolume!):'--',sendsVisible:visible,sends:visible?mixerSendsDisplay(a.dualMonoSends):null}},
    usb:{volume:u.volume,sends:u.sends,display:{volume:display.hex(u.volume),sendsVisible:true,sends:mixerSendsDisplay(u.sends)}}};
}
const mixerLimiterInstances=new WeakSet<object>();
/** Independently owned, editable Limiter controls. @category Mixer and Effects */
export class MixerLimiterParameters extends DomainObject {
  #amount: number;
  #attack: number;
  #release: number;
  /** LIM amount, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get amount(): number { return this.#amount; }
  set amount(value: number) { this.#amount=mixerByte(value,'limiter.amount','MixerLimiterParameters.amount'); }
  /** ATK, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get attack(): number { return this.#attack; }
  set attack(value: number) { this.#attack=mixerByte(value,'limiter.attack','MixerLimiterParameters.attack'); }
  /** REL, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get release(): number { return this.#release; }
  set release(value: number) { this.#release=mixerByte(value,'limiter.release','MixerLimiterParameters.release'); }
  /** Validate numeric options or independently copy current Limiter controls. */
  constructor(options: MixerLimiterParametersOptions = {}) {
    assertDomainInput(options, 'MixerLimiterParameters');
    super();let v=authoringOptions(options,'MixerLimiterParameters',['amount','attack','release']);
    if(!(options instanceof MixerLimiterParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerLimiterParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'limiter']));
    this.#amount=mixerByte(v.amount,'limiter.amount','MixerLimiterParameters.amount');
    this.#attack=mixerByte(v.attack,'limiter.attack','MixerLimiterParameters.attack');
    this.#release=mixerByte(v.release,'limiter.release','MixerLimiterParameters.release');
    mixerLimiterInstances.add(this);
    exposeAccessors(this,['amount','attack','release']);Object.freeze(this);
    registerDomainInstance(this, MixerLimiterParameters.prototype);
  }
  /** Independent copy of the current amount, attack and release.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MixerLimiterParameters { requireDomainInstance(this, MixerLimiterParameters.prototype, validationAt('MixerLimiterParameters.clone')); return new MixerLimiterParameters(this); }
  /** @internal */ [cloneDomain](): MixerLimiterParameters { return this.clone(); }
}
const mixerDJFilterInstances=new WeakSet<object>();
/** Independently owned DJ filter settings with a named type. @category Mixer and Effects */
export class MixerDJFilterParameters extends DomainObject {
  #type: MixerDJFilterParametersState['type'];
  #cutoff: number;
  #resonance: number;
  /** Named type, including unknown stored codes. Assign a known numeric code (0–2).
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get type(): MixerDJFilterParametersState['type'] { return this.#type; }
  set type(value: number) {
    if(typeof value!=='number'||!Number.isInteger(value)) throw validationError('MixerDJFilterParameters.type','a known numeric DJ filter type code (0–2)');
    const type=atValidationPath('MixerDJFilterParameters.type', () => MixerDJFilterParameters.resolveType(value));
    requireKnownEnum(type,'MixerDJFilterParameters.type');
    this.#type=type;
  }
  /** DJF cutoff, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get cutoff(): number { return this.#cutoff; }
  set cutoff(value: number) { this.#cutoff=mixerByte(value,'djFilter.cutoff','MixerDJFilterParameters.cutoff'); }
  /** RES, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get resonance(): number { return this.#resonance; }
  set resonance(value: number) { this.#resonance=mixerByte(value,'djFilter.resonance','MixerDJFilterParameters.resonance'); }
  /** Resolve a numeric code, canonical ID or exact label without editing. Unknown byte codes remain unlabeled. */
  static resolveType(input: number | string): MixerDJFilterParametersState['type'] {
    return resolveEnum(catalogs.mixer_effects_6_5_0_dj_filter_type,input,validationAt('MixerDJFilterParameters.resolveType'));
  }
  /** Validate numeric options and require a known type.
   * @remarks Copy existing settings losslessly, including an unknown stored type.
   */ constructor(options?: MixerDJFilterParametersOptions);
  /** Copy existing settings losslessly, including an unknown stored type. */ constructor(options: MixerDJFilterParameters);
  constructor(options: MixerDJFilterParametersOptions | MixerDJFilterParameters = {}) {
    assertDomainInput(options, 'MixerDJFilterParameters');
    super();
    const copying=options instanceof MixerDJFilterParameters;
    let v=copying ? {type:options.type.value,cutoff:options.cutoff,resonance:options.resonance} : authoringOptions(options,'MixerDJFilterParameters',['type','cutoff','resonance']) as unknown as Required<MixerDJFilterParametersOptions>;
    if(!(options instanceof MixerDJFilterParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerDJFilterParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'djFilter']));
    const type=atValidationPath('MixerDJFilterParameters.type', () => MixerDJFilterParameters.resolveType(v.type as number));
    if(!copying&&!preservesEnums(options)) requireKnownEnum(type,'MixerDJFilterParameters.type');
    this.#type=type;
    this.#cutoff=mixerByte(v.cutoff,'djFilter.cutoff','MixerDJFilterParameters.cutoff');
    this.#resonance=mixerByte(v.resonance,'djFilter.resonance','MixerDJFilterParameters.resonance');
    mixerDJFilterInstances.add(this);
    exposeAccessors(this,['type','cutoff','resonance']);Object.freeze(this);
    registerDomainInstance(this, MixerDJFilterParameters.prototype);
  }
  /** Independent copy retaining the original type code.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MixerDJFilterParameters { requireDomainInstance(this, MixerDJFilterParameters.prototype, validationAt('MixerDJFilterParameters.clone')); return new MixerDJFilterParameters(this); }
  /** @internal */ [cloneDomain](): MixerDJFilterParameters { return this.clone(); }
}
const mixerOTTInstances=new WeakSet<object>();
/** Independently owned, editable OTT controls. @category Mixer and Effects */
export class MixerOTTParameters extends DomainObject {
  #amount: number;
  #time: number;
  #color: number;
  /** OTT amount, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get amount(): number { return this.#amount; }
  set amount(value: number) { this.#amount=mixerByte(value,'ott','MixerOTTParameters.amount'); }
  /** TIME, integer 0–255; no physical time unit is inferred.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get time(): number { return this.#time; }
  set time(value: number) { this.#time=mixerByte(value,'ottDetails.time','MixerOTTParameters.time'); }
  /** COLOR, integer 0–255; an OTT control, not a Theme color.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get color(): number { return this.#color; }
  set color(value: number) { this.#color=mixerByte(value,'ottDetails.color','MixerOTTParameters.color'); }
  /** Validate numeric options.
   * @remarks Independently copy existing amount/time/color settings.
   */ constructor(options?: MixerOTTParametersOptions);
  /** Independently copy existing amount/time/color settings. */ constructor(options: MixerOTTParameters);
  constructor(options: MixerOTTParametersOptions | MixerOTTParameters = {}) {
    assertDomainInput(options, 'MixerOTTParameters');
    super();let v=options instanceof MixerOTTParameters ? options : authoringOptions(options,'MixerOTTParameters',['amount','time','color']);
    if(!(options instanceof MixerOTTParameters) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerOTTParametersOptions>>('song/'+'6.5.0'+'/default',['mixer', 'ott']));
    this.#time=mixerByte(v.time,'ottDetails.time','MixerOTTParameters.time');
    this.#color=mixerByte(v.color,'ottDetails.color','MixerOTTParameters.color');
    this.#amount=mixerByte(v.amount,'ott','MixerOTTParameters.amount');
    mixerOTTInstances.add(this);
    exposeAccessors(this,['amount','time','color']);Object.freeze(this);
    registerDomainInstance(this, MixerOTTParameters.prototype);
  }
  /** Independent copy of current OTT controls.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): MixerOTTParameters { requireDomainInstance(this, MixerOTTParameters.prototype, validationAt('MixerOTTParameters.clone')); return new MixerOTTParameters(this); }
  /** @internal */ [cloneDomain](): MixerOTTParameters { return this.clone(); }
}
/** Inputs for one Mixer track. @category Mixer and Effects */
export interface MixerTrackOptions {
  /** Volume, integer 0–255. */ readonly volume?: number;
}
/** @internal */
export type MixerTrackState = Required<MixerTrackOptions>;
/** One independently editable Mixer track. @category Mixer and Effects */
export class MixerTrack extends DomainObject {
  #volume: number;
  /** Validate inputs or independently copy an existing track. */
  constructor(options: MixerTrackOptions | MixerTrack = {}) {
    assertDomainInput(options, 'MixerTrack');
    super();
    let v=options instanceof MixerTrack ? options : authoringOptions(options,'MixerTrack',['volume']);
    if(!(options instanceof MixerTrack) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerTrackOptions>>('song/'+'6.5.0'+'/default',['mixer', 'tracks', '1']));
    this.#volume=mixerByte(v.volume,'trackVolumes.*','MixerTrack.volume');
    exposeAccessors(this,['volume']);Object.freeze(this);
    registerDomainInstance(this, MixerTrack.prototype);
  }
  /** Volume, integer 0–255. Invalid edits throw M8ValidationError without changing state. */
  get volume(): number { return this.#volume; }
  set volume(value: number) { this.#volume=mixerByte(value,'trackVolumes.*','MixerTrack.volume'); }
  /** Independent copy of this track's current volume.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MixerTrack { requireDomainInstance(this, MixerTrack.prototype, validationAt('MixerTrack.clone')); return new MixerTrack(this); }
  /** @internal */ [cloneDomain](): MixerTrack { return this.clone(); }
}
/** Fixed owned Mixer tracks, keyed by M8 track numbers 1–8. @category Mixer and Effects */
export type MixerTracks = {readonly [track in SongTrackNumber]: MixerTrack};
/** Optional Mixer overrides; omitted controls and owned children use M8 defaults.
 * MIX, track levels and sends use UI-verified 0–255 bounds. Remaining numeric
 * controls retain schema storage bounds pending separate UI-limit review.
 * @category Mixer and Effects
 */
export interface MixerOptions {
  /** MIX level byte, not output-jack volume. */ readonly mix?: number;
  /** Exactly keys 1–8, each copied into an owned MixerTrack. */ readonly tracks?: {readonly [track in SongTrackNumber]: MixerTrackOptions | MixerTrack};
  /** Main sends. */ readonly sends?: MixerSendsParametersOptions | MixerSendsParameters;
  /** Owned analog and USB inputs. */ readonly inputs?: {
    readonly analog?: AnalogInputParametersOptions | AnalogInputParameters;
    readonly usb?: USBInputParametersOptions | USBInputParameters;
  };
  /** Limiter settings. */ readonly limiter?: MixerLimiterParametersOptions | MixerLimiterParameters;
  /** DJ filter settings. */ readonly djFilter?: MixerDJFilterParametersOptions | MixerDJFilterParameters;
  /** Soft clipping enabled. */ readonly softClip?: boolean;
  /** Independently copied OTT amount, time and color. */ readonly ott?: MixerOTTParametersOptions | MixerOTTParameters;
  /** Global Mixer EQ, copied independently. */ readonly eq?: Partial<EQOptions> | EQ;
}
/** @internal Complete adapter state, separate from authoring inputs. */
export type MixerState = WithEQ<S['mixer']>;
/** @internal Schema-shaped projection; public tracks remain keyed 1–8. */
export function mixerStateOf(value: Mixer): MixerState {
  const {tracks,mix,ott,...fields}=value;
  return {...fields,djFilter:value.djFilter,limiter:value.limiter,sends:value.sends,eq:value.eq,softClip:value.softClip,inputs:mixerInputState(value.inputs),ott:ott.amount,ottDetails:{time:ott.time,color:ott.color,display:{time:display.hex(ott.time),color:display.hex(ott.color)}},volume:mix,trackVolumes:Object.values(tracks).map(track=>track.volume),
    display:{volume:display.hex(mix),trackVolumes:Object.values(tracks).map(track=>display.hex(track.volume)),sends:mixerSendsDisplay(value.sends),limiter:display.hex(value.limiter.amount),djFilter:display.hex(value.djFilter.cutoff),ott:display.hex(ott.amount)}};
}
const mixerHydration = new WeakSet<object>();
/** @internal */
export function mixerFromValues(values: MixerState | Mixer): Mixer {
  if (values instanceof Mixer) return values.clone();
  const v = validated('Mixer', values);
  const {trackVolumes,volume,ott,ottDetails,...fields}=v;
  const input = {...fields, inputs:{analog:new AnalogInputParameters(preserveEnums({volume:v.inputs.analog.volume,dualMonoVolume:v.inputs.analogDualMono.volume===255?null:v.inputs.analogDualMono.volume,sends:v.inputs.analog.sends,dualMonoSends:v.inputs.analogDualMono.sends})),usb:new USBInputParameters({volume:v.inputs.usb.volume,sends:v.inputs.usb.sends})}, ott:{amount:ott,time:ottDetails.time,color:ottDetails.color}, mix:volume, tracks:Object.fromEntries(trackVolumes.map((volume,i)=>[i+1,{volume}])), djFilter: {...v.djFilter,type:v.djFilter.type.value}, eq:eqFromValues(v.eq)};
  mixerHydration.add(input);
  return new Mixer(input as unknown as MixerOptions);
}
const mixerInstances=new WeakSet<object>();
/** Stored Mixer settings and independently owned EQ, with derived display and visibility.
 * MIX, track volumes, sends, inputs and Limiter controls support validated editing;
 * DJ filter and OTT controls are editable; soft clipping has explicit enable/disable methods.
 * EQ bands retain their reviewed editing API.
 * @category Mixer and Effects
 */
export class Mixer extends DomainObject {
  #mix: number;
  #softClip: MixerState['softClip'];
  /** Eight owned track objects; keys 1–8 cannot be added, removed or replaced. */
  declare readonly tracks: MixerTracks;
  /** Mix level, integer 0–255; distinct from audio-output jack volume.
   * Invalid assignments throw M8ValidationError without changing state.
   */
  get mix(): number { return this.#mix; }
  set mix(value: number) { this.#mix=mixerByte(value,'volume','Mixer.mix'); }
  #sends: MixerSendsParameters;
  /** Stored main sends. Assign a MixerSendsParameters instance to install an
   * independent copy of all three levels. Retained old references stay detached;
   * input sends, including hidden sends, and other controls remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get sends(): MixerSendsParameters { return this.#sends; }
  set sends(value: MixerSendsParameters) {
    if(!mixerSendsInstances.has(value)) throw validationError('Mixer.sends','a MixerSendsParameters instance');
    this.#sends=new MixerSendsParameters(value);
  }
  /** Stable input container with exactly analog and usb. Retained container references
   * observe replacements; replaced inputs remain detached. Each assignment validates
   * the matching class and independently copies it, preserving stored outliers and
   * hidden sends. Other Mixer controls and source bytes remain unchanged.
   * @throws {@link M8ValidationError} at Mixer.inputs.analog or Mixer.inputs.usb
   * for invalid assignments; the installed input remains unchanged.
   */
  declare readonly inputs: {
    /** Assign an AnalogInputParameters instance to install a lossless copy. */
    analog: AnalogInputParameters;
    /** Assign a USBInputParameters instance to install an independent copy. */
    usb: USBInputParameters;
  };
  #limiter: MixerLimiterParameters;
  /** Owned Limiter settings. Assign a MixerLimiterParameters instance to install
   * an independent copy of amount, attack and release. Old references stay
   * detached; other Mixer controls remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get limiter(): MixerLimiterParameters { return this.#limiter; }
  set limiter(value: MixerLimiterParameters) {
    if(!mixerLimiterInstances.has(value)) throw validationError('Mixer.limiter','a MixerLimiterParameters instance');
    this.#limiter=new MixerLimiterParameters(value);
  }
  #djFilter: MixerDJFilterParameters;
  /** Owned DJ filter settings. Assign a MixerDJFilterParameters instance to
   * install an independent copy, preserving unknown stored type codes. Old
   * references stay detached; other controls remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get djFilter(): MixerDJFilterParameters { return this.#djFilter; }
  set djFilter(value: MixerDJFilterParameters) {
    if(!mixerDJFilterInstances.has(value)) throw validationError('Mixer.djFilter','a MixerDJFilterParameters instance');
    this.#djFilter=new MixerDJFilterParameters(value);
  }
  /** Boolean when known; unknown stored values survive reads and copies until explicitly changed.
   * Use enableSoftClip or disableSoftClip to edit; direct assignment is unsupported.
   */
  get softClip(): MixerState['softClip'] { return this.#softClip; }
  /** Enable soft clipping. Repeated calls keep it enabled; replaces an unknown stored value. */
  enableSoftClip(): void { this.#softClip=true; }
  /** Disable soft clipping. Repeated calls keep it disabled; replaces an unknown stored value. */
  disableSoftClip(): void { this.#softClip=false; }
  #ott: MixerOTTParameters;
  /** Owned OTT controls. Assign a MixerOTTParameters instance to install an
   * independent copy of amount, time and color. Old references stay detached;
   * other Mixer controls remain unchanged.
   * @throws {@link M8ValidationError} for non-instances; state remains unchanged.
   */
  get ott(): MixerOTTParameters { return this.#ott; }
  set ott(value: MixerOTTParameters) {
    if(!mixerOTTInstances.has(value)) throw validationError('Mixer.ott','a MixerOTTParameters instance');
    this.#ott=new MixerOTTParameters(value);
  }
  #eq: EQ;
  /** Independently owned global EQ. Assign an EQ instance to install a lossless independent copy.
   * @remarks Stored outliers are preserved. Construct plain options with new EQ first.
   * Retained prior EQs stay detached; other controls and EQs remain unchanged.
   * @throws {@link M8ValidationError} for invalid input; the current EQ remains installed.
   */
  get eq(): EQ { return this.#eq; }
  set eq(value: EQ) { this.#eq = copyOwnedEQ(value, 'Mixer.eq'); }
  /** Construct complete numeric/boolean settings; derived display fields are not inputs.
   * @remarks Independently copy an existing Mixer, preserving unknown stored values.
   */
  constructor(options?: MixerOptions);
  /** Independently copy an existing Mixer, preserving unknown stored values. */
  constructor(options: Mixer);
  constructor(options: MixerOptions | Mixer = {}) {
    assertDomainInput(options, 'Mixer');
    super();
    const copying = options instanceof Mixer;
    const preserve = copying || mixerHydration.has(options);
    let v= copying ? {...options, ott:options.ott, limiter:options.limiter, sends:options.sends, eq:options.eq, softClip:options.softClip, mix:options.mix, tracks:options.tracks, djFilter:{type:options.djFilter.type.value,cutoff:options.djFilter.cutoff,resonance:options.djFilter.resonance}}
      : preserve ? options as Required<MixerOptions> : authoringOptions(options,'Mixer',['mix','tracks','sends','inputs','limiter','djFilter','softClip','ott','eq']) as unknown as Required<MixerOptions>;
    if(!(options instanceof Mixer) && !preservesEnums(options) && !mixerHydration.has(options)) v=completeDefaults(v,canonicalDefaults<Required<MixerOptions>>('song/'+'6.5.0'+'/default',['mixer']));
    const inputs=preserve ? v.inputs! : completeDefaults(authoringOptions(v.inputs,'Mixer.inputs',['analog','usb']),canonicalDefaults<Required<NonNullable<MixerOptions['inputs']>>>('song/6.5.0/default',['mixer','inputs']));
    const sends=atValidationPath('Mixer.sends', () => new MixerSendsParameters(v.sends));
    const limiter=atValidationPath('Mixer.limiter', () => new MixerLimiterParameters(v.limiter));
    const djInput=v.djFilter;
    const djFilter=atValidationPath('Mixer.djFilter', () => djInput instanceof MixerDJFilterParameters ? djInput.clone()
      : new MixerDJFilterParameters(preserve ? preserveEnums(djInput) : djInput));
    const ottParameters=atValidationPath('Mixer.ott', () => new MixerOTTParameters(v.ott));
    const ott=ottParameters.amount;
    const ottDetails={time:ottParameters.time,color:ottParameters.color,display:{time:display.hex(ottParameters.time),color:display.hex(ottParameters.color)}};
    if(!preserve && typeof v.softClip!=='boolean') throw validationError('Mixer.softClip','a boolean');
    const volume=mixerByte(v.mix,'volume','Mixer.mix');
    if(!v.tracks || typeof v.tracks!=='object' || Array.isArray(v.tracks) ||
        Reflect.ownKeys(v.tracks).length!==collectionSizes.Mixer.trackVolumes ||
        Array.from({length:collectionSizes.Mixer.trackVolumes},(_,i)=>i+1).some(n=>!Object.prototype.hasOwnProperty.call(v.tracks,n)))
      throw validationError('Mixer.tracks','an object with exactly the eight own keys 1 through 8');
    const tracks=Object.freeze(Object.fromEntries(Object.entries(v.tracks).map(([key,value])=>{
      try { if(value===undefined) throw validationError('MixerTrack','a present track options object');return [key,new MixerTrack(value as MixerTrackOptions)]; }
      catch(error) {
        if(error instanceof M8ValidationError) throw rebaseValidationError(error, `Mixer.tracks[${key}]`);
        throw error;
      }
    }))) as MixerTracks;
    const trackVolumes=Object.values(tracks).map(track=>track.volume);
    let analog=atValidationPath('Mixer.inputs.analog', () => new AnalogInputParameters(inputs.analog)),usb=atValidationPath('Mixer.inputs.usb', () => new USBInputParameters(inputs.usb));
    const ownedInputs=Object.freeze(Object.defineProperties({}, {
      analog:{enumerable:true,get:()=>analog,set:(value: AnalogInputParameters)=>{
        if(!analogInputInstances.has(value)) throw validationError('Mixer.inputs.analog','an AnalogInputParameters instance');
        analog=new AnalogInputParameters(value);
      }},
      usb:{enumerable:true,get:()=>usb,set:(value: USBInputParameters)=>{
        if(!usbInputInstances.has(value)) throw validationError('Mixer.inputs.usb','a USBInputParameters instance');
        usb=new USBInputParameters(value);
      }},
    })) as Mixer['inputs'];
    const state={volume,trackVolumes,sends,limiter,djFilter,ottDetails,ott,softClip:v.softClip,
      inputs:mixerInputState(ownedInputs),
      display:{volume:display.hex(volume),trackVolumes:trackVolumes.map(x=>display.hex(x)),sends:mixerSendsDisplay(sends),limiter:display.hex(limiter.amount),djFilter:display.hex(djFilter.cutoff),ott:display.hex(ott)},
      eq:ownedDefaultEQ(v.eq,'mixer')};
    validateConstructor('Mixer',state);
    this.#mix=volume;
    this.#softClip=immutableSnapshot(v.softClip);
    const {volume:_,trackVolumes:__,display:___,ott:____,ottDetails:_____,softClip:______,sends:_______,inputs:________,limiter:_________,djFilter:__________,eq,...owned}=state;
    this.#eq=eq;this.#sends=sends;this.#limiter=limiter;this.#djFilter=djFilter;this.#ott=ottParameters;
    exposeAccessors(this,['mix','softClip','eq','sends','limiter','djFilter','ott']);
    mixerInstances.add(this);
    Object.defineProperty(this,'inputs',{enumerable:true,value:ownedInputs});
    initialize(this,{...owned,tracks});
    registerDomainInstance(this, Mixer.prototype);
  }
  /** Independent copy retaining unknown stored choices and hidden sends.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Mixer { requireDomainInstance(this, Mixer.prototype, validationAt('Mixer.clone')); return new Mixer(this); }
  /** @internal */ [cloneDomain](): Mixer { return this.clone(); }
}
/** @internal */
export type ModFXParametersState = S['effects']['modFx'];
/** @internal */
export type ModFXState = WithEQ<ModFXParametersState>;
/** @internal */
export type DelayParametersState = S['effects']['delay'];
/** @internal */
export type DelayState = WithEQ<DelayParametersState>;
/** @internal */
export type ReverbParametersState = S['effects']['reverb'];
/** @internal */
export type ReverbState = WithEQ<ReverbParametersState>;
/** @internal */
export interface EffectsState { readonly modFx: ModFXState; readonly delay: DelayState; readonly reverb: ReverbState; }
function modFXCatalog(version: ModFXSchemaVersion, path: ValidationLocation = 'ModFX.schemaVersion') {
  const context=selectSchema('modFx',{schemaVersion:version},'ModFX');
  const key=schemaEntry(context).capabilities.modFxCatalog as keyof typeof catalogs;
  return catalogs[key] as typeof catalogs.mixer_effects_6_6_2_mod_fx_type;
}
const modFXVersions=new WeakMap<object,ModFXSchemaVersion>();
const effectInstances=new WeakSet<object>();
function effectNumbers(name: string, value: unknown, keys: readonly string[]): Record<string,number> {
  const v=authoringOptions(value,name,keys);
  for(const [key,item] of Object.entries(v)) {
    const rule=validationRules[name]![key];
    if(typeof item!=='number'||!Number.isInteger(item)||item<rule.min||item>rule.max)
      throw validationError(`${name}.${key}`,`an integer from ${rule.min} through ${rule.max}`);
  }
  return v as Record<string,number>;
}
/** Editable ModFX controls and independently owned EQ, with schema-aware type resolution. @category Mixer and Effects */
export class ModFX extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #eq: EQ;
  /** Independently owned global EQ. Assign an EQ instance to install a lossless independent copy.
   * @remarks Stored outliers are preserved. Construct plain options with new EQ first.
   * Retained prior EQs stay detached; other controls and EQs remain unchanged.
   * @throws {@link M8ValidationError} for invalid input; the current EQ remains installed.
   */
  get eq(): EQ { return this.#eq; }
  set eq(value: EQ) { this.#eq = copyOwnedEQ(value, 'ModFX.eq'); }
  #type: ModFXParametersState['type'];
  #depth: number;
  #frequency: number;
  #width: number;
  #reverbSend: number;
  /** Named type, including unknown stored codes. Assign a known code for this object's schema.
   * Song schema 6.5.0 allows 0–2; 6.6.2 allows 0–3 (including COMB).
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get type(): ModFXParametersState['type'] { return this.#type; }
  set type(value: number) {
    const code=effectNumbers('ModFX',{type:value},['type']).type!;
    const type=atValidationPath('ModFX.type', () => this.resolveType(code));requireKnownEnum(type,'ModFX.type');this.#type=type;
  }
  /** MOD DEPTH, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get depth(): number { return this.#depth; }
  set depth(value: number) { this.#depth=effectNumbers('ModFX',{depth:value},['depth']).depth!; }
  /** FRQ, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get frequency(): number { return this.#frequency; }
  set frequency(value: number) { this.#frequency=effectNumbers('ModFX',{frequency:value},['frequency']).frequency!; }
  /** STEREO WIDTH, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get width(): number { return this.#width; }
  set width(value: number) { this.#width=effectNumbers('ModFX',{width:value},['width']).width!; }
  /** REVERB SEND, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get reverbSend(): number { return this.#reverbSend; }
  set reverbSend(value: number) { this.#reverbSend=effectNumbers('ModFX',{reverbSend:value},['reverbSend']).reverbSend!; }

  /** Resolve a code, canonical ID or exact label using explicit schema context. Unknown byte codes remain unlabeled. */
  static resolveType(input: number | string, schema: SchemaOptions): ModFXParametersState['type'] {
    return resolveEnum(modFXCatalog(selectSchema('modFx',schema,'ModFX.resolveType').version as ModFXSchemaVersion,validationAt('ModFX.resolveType','schemaVersion')),input,validationAt('ModFX.resolveType'));
  }
  /** Resolve using this object's retained schema context. */
  resolveType(input: number | string): ModFXParametersState['type'] { return ModFX.resolveType(input,{schemaVersion:modFXVersions.get(this)!}); }
  /** Validate new numeric controls against an explicit Song schema. */ constructor(options: ModFXOptions | undefined, schema: SchemaOptions);
  /** Copy controls and schema context losslessly. */ constructor(options: ModFX, schema?: SchemaOptions);
  constructor(options: ModFXOptions | ModFX = {}, schema?: SchemaOptions) {
    assertDomainInput(options, 'ModFX');
    super();
    let supplied=options instanceof ModFX ? options : authoringOptions(options,'ModFX',['type', 'depth', 'frequency', 'width', 'reverbSend', 'eq']) as unknown as Required<ModFXOptions>;
    const copy=options instanceof ModFX;
    const version=bindSchema(this,'modFx',schema,'ModFX',copy?options:undefined).version as ModFXSchemaVersion;
    modFXCatalog(version);
    if(!(options instanceof ModFX) && !preservesEnums(options)) supplied=completeDefaults(supplied,canonicalDefaults<Required<ModFXOptions>>('song/'+this.schema.version+'/default',['effects', 'modFx']));
    const input=copy ? {type:options.type.value,depth:options.depth,frequency:options.frequency,width:options.width,reverbSend:options.reverbSend} : Object.fromEntries(['type', 'depth', 'frequency', 'width', 'reverbSend'].map(key=>[key,(supplied as unknown as Record<string,unknown>)[key]]));
    const v=effectNumbers('ModFX',input,['type','depth','frequency','width','reverbSend']);
    const type=ModFX.resolveType(v.type!,{schemaVersion:version});
    if(!copy&&!preservesEnums(options)) requireKnownEnum(type,'ModFX.type');
    modFXVersions.set(this,version);
    this.#type=type;this.#depth=v.depth!;this.#frequency=v.frequency!;
    this.#width=v.width!;this.#reverbSend=v.reverbSend!;
    exposeAccessors(this,['type','depth','frequency','width','reverbSend']);
    this.#eq=ownedDefaultEQ(supplied.eq,'modFX');
    exposeAccessors(this,['eq']);
    effectInstances.add(this);
    initialize(this,{});
    registerDomainInstance(this, ModFX.prototype);
  }
  /** Independent copy retaining stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): ModFX { requireDomainInstance(this, ModFX.prototype, validationAt('ModFX.clone')); return new ModFX(this); }
  /** @internal */ [cloneDomain](): ModFX { return this.clone(); }
}
/** Editable Delay controls and independently owned EQ. @category Mixer and Effects */
export class Delay extends DomainObject {
  #eq: EQ;
  /** Independently owned global EQ. Assign an EQ instance to install a lossless independent copy.
   * @remarks Stored outliers are preserved. Construct plain options with new EQ first.
   * Retained prior EQs stay detached; other controls and EQs remain unchanged.
   * @throws {@link M8ValidationError} for invalid input; the current EQ remains installed.
   */
  get eq(): EQ { return this.#eq; }
  set eq(value: EQ) { this.#eq = copyOwnedEQ(value, 'Delay.eq'); }
  #timeLeft: number;
  #timeRight: number;
  #feedback: number;
  #width: number;
  #reverbSend: number;
  /** TIME L, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get timeLeft(): number { return this.#timeLeft; }
  set timeLeft(value: number) { this.#timeLeft=effectNumbers('Delay',{timeLeft:value},['timeLeft']).timeLeft!; }
  /** TIME R, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get timeRight(): number { return this.#timeRight; }
  set timeRight(value: number) { this.#timeRight=effectNumbers('Delay',{timeRight:value},['timeRight']).timeRight!; }
  /** FEEDBACK, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get feedback(): number { return this.#feedback; }
  set feedback(value: number) { this.#feedback=effectNumbers('Delay',{feedback:value},['feedback']).feedback!; }
  /** STEREO WIDTH, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get width(): number { return this.#width; }
  set width(value: number) { this.#width=effectNumbers('Delay',{width:value},['width']).width!; }
  /** REVERB SEND, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get reverbSend(): number { return this.#reverbSend; }
  set reverbSend(value: number) { this.#reverbSend=effectNumbers('Delay',{reverbSend:value},['reverbSend']).reverbSend!; }

  /** Validate numeric controls.
   * @remarks Independently copy existing controls.
   */ constructor(options?: DelayOptions);
  /** Independently copy existing controls. */ constructor(options: Delay);
  constructor(options: DelayOptions | Delay = {}) {
    assertDomainInput(options, 'Delay');
    super();
    let supplied=options instanceof Delay ? options : authoringOptions(options,'Delay',['timeLeft', 'timeRight', 'feedback', 'width', 'reverbSend', 'eq']) as unknown as Required<DelayOptions>;
    if(!(options instanceof Delay) && !preservesEnums(options)) supplied=completeDefaults(supplied,canonicalDefaults<Required<DelayOptions>>('song/'+'6.5.0'+'/default',['effects', 'delay']));
    const input=options instanceof Delay ? {timeLeft:options.timeLeft,timeRight:options.timeRight,feedback:options.feedback,width:options.width,reverbSend:options.reverbSend} : Object.fromEntries(['timeLeft', 'timeRight', 'feedback', 'width', 'reverbSend'].map(key=>[key,(supplied as unknown as Record<string,unknown>)[key]]));
    const v=effectNumbers('Delay',input,['timeLeft', 'timeRight', 'feedback', 'width', 'reverbSend']);
    this.#timeLeft=v.timeLeft!;
    this.#timeRight=v.timeRight!;
    this.#feedback=v.feedback!;
    this.#width=v.width!;
    this.#reverbSend=v.reverbSend!;
    exposeAccessors(this,['timeLeft','timeRight','feedback','width','reverbSend']);
    this.#eq=ownedDefaultEQ(supplied.eq,'delay');
    exposeAccessors(this,['eq']);
    effectInstances.add(this);
    initialize(this,{});
    registerDomainInstance(this, Delay.prototype);
  }
  /** Independent copy retaining stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): Delay { requireDomainInstance(this, Delay.prototype, validationAt('Delay.clone')); return new Delay(this); }
  /** @internal */ [cloneDomain](): Delay { return this.clone(); }
}
/** Editable Reverb controls and independently owned EQ. @category Mixer and Effects */
export class Reverb extends DomainObject {
  #eq: EQ;
  /** Independently owned global EQ. Assign an EQ instance to install a lossless independent copy.
   * @remarks Stored outliers are preserved. Construct plain options with new EQ first.
   * Retained prior EQs stay detached; other controls and EQs remain unchanged.
   * @throws {@link M8ValidationError} for invalid input; the current EQ remains installed.
   */
  get eq(): EQ { return this.#eq; }
  set eq(value: EQ) { this.#eq = copyOwnedEQ(value, 'Reverb.eq'); }
  #roomSize: number;
  #decay: number;
  #shimmer: number;
  #depth: number;
  #frequency: number;
  #width: number;
  /** ROOM SIZE, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get roomSize(): number { return this.#roomSize; }
  set roomSize(value: number) { this.#roomSize=effectNumbers('Reverb',{roomSize:value},['roomSize']).roomSize!; }
  /** DECAY, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get decay(): number { return this.#decay; }
  set decay(value: number) { this.#decay=effectNumbers('Reverb',{decay:value},['decay']).decay!; }
  /** SHIMMER, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get shimmer(): number { return this.#shimmer; }
  set shimmer(value: number) { this.#shimmer=effectNumbers('Reverb',{shimmer:value},['shimmer']).shimmer!; }
  /** MOD DEPTH, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get depth(): number { return this.#depth; }
  set depth(value: number) { this.#depth=effectNumbers('Reverb',{depth:value},['depth']).depth!; }
  /** FRQ, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get frequency(): number { return this.#frequency; }
  set frequency(value: number) { this.#frequency=effectNumbers('Reverb',{frequency:value},['frequency']).frequency!; }
  /** STEREO WIDTH, integer 0–255; no unset or special choices.
   * @throws {@link M8ValidationError} for invalid assignments; state remains unchanged.
   */
  get width(): number { return this.#width; }
  set width(value: number) { this.#width=effectNumbers('Reverb',{width:value},['width']).width!; }

  /** Validate numeric controls.
   * @remarks Independently copy existing controls.
   */ constructor(options?: ReverbOptions);
  /** Independently copy existing controls. */ constructor(options: Reverb);
  constructor(options: ReverbOptions | Reverb = {}) {
    assertDomainInput(options, 'Reverb');
    super();
    let supplied=options instanceof Reverb ? options : authoringOptions(options,'Reverb',['roomSize', 'decay', 'shimmer', 'depth', 'frequency', 'width', 'eq']) as unknown as Required<ReverbOptions>;
    if(!(options instanceof Reverb) && !preservesEnums(options)) supplied=completeDefaults(supplied,canonicalDefaults<Required<ReverbOptions>>('song/'+'6.5.0'+'/default',['effects', 'reverb']));
    const input=options instanceof Reverb ? {roomSize:options.roomSize,decay:options.decay,shimmer:options.shimmer,depth:options.depth,frequency:options.frequency,width:options.width} : Object.fromEntries(['roomSize', 'decay', 'shimmer', 'depth', 'frequency', 'width'].map(key=>[key,(supplied as unknown as Record<string,unknown>)[key]]));
    const v=effectNumbers('Reverb',input,['roomSize', 'decay', 'shimmer', 'depth', 'frequency', 'width']);
    this.#roomSize=v.roomSize!;
    this.#decay=v.decay!;
    this.#shimmer=v.shimmer!;
    this.#depth=v.depth!;
    this.#frequency=v.frequency!;
    this.#width=v.width!;
    exposeAccessors(this,['roomSize','decay','shimmer','depth','frequency','width']);
    this.#eq=ownedDefaultEQ(supplied.eq,'reverb');
    exposeAccessors(this,['eq']);
    effectInstances.add(this);
    initialize(this,{});
    registerDomainInstance(this, Reverb.prototype);
  }
  /** Independent copy retaining stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): Reverb { requireDomainInstance(this, Reverb.prototype, validationAt('Reverb.clone')); return new Reverb(this); }
  /** @internal */ [cloneDomain](): Reverb { return this.clone(); }
}
function requireEffectInstance(value: unknown, type: typeof ModFX | typeof Delay | typeof Reverb, path: string): void {
  if(!(value instanceof type) || !effectInstances.has(value))
    throw validationError(path, `a ${type.name} instance; construct options first`);
}
const effectsVersions=new WeakMap<Effects,ModFXSchemaVersion>();
/** Independently owned, replaceable ModFX, Delay and Reverb. @category Mixer and Effects */
export class Effects extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #modFx: ModFX;
  #delay: Delay;
  #reverb: Reverb;
  #schemaVersion: ModFXSchemaVersion;
  /** Owned ModFX. Assignment installs an independent copy, including its EQ and
   * stored outliers. Requires the same schema version as this Effects container;
   * no automatic conversion occurs. Invalid inputs leave all effects unchanged.
   */
  get modFx(): ModFX { return this.#modFx; }
  set modFx(value: ModFX) {
    requireEffectInstance(value,ModFX,'Effects.modFx');
    requireSchema(value,this.schema,'modFx','Effects.modFx');
    this.#modFx=new ModFX(value);
  }
  /** Owned Delay. Assignment validates and independently copies a Delay and its
   * EQ, preserving stored outliers. Prior references remain detached.
   */
  get delay(): Delay { return this.#delay; }
  set delay(value: Delay) { requireEffectInstance(value,Delay,'Effects.delay');this.#delay=new Delay(value); }
  /** Owned Reverb. Assignment validates and independently copies a Reverb and its
   * EQ, preserving stored outliers. Prior references remain detached.
   */
  get reverb(): Reverb { return this.#reverb; }
  set reverb(value: Reverb) { requireEffectInstance(value,Reverb,'Effects.reverb');this.#reverb=new Reverb(value); }
  /** Construct effects; numeric ModFX parameter inputs require explicit schema context. */ constructor(options: EffectsOptions | undefined, schema: SchemaOptions);
  /** Independently copy all effects and their retained schema context. */ constructor(options: Effects, schema?: SchemaOptions);
  constructor(options: EffectsOptions | Effects = {}, schema?: SchemaOptions) {
    assertDomainInput(options, 'Effects');
    super();bindSchema(this,'effects',schema,'Effects',options instanceof Effects?options:undefined);let v=options instanceof Effects ? options : authoringOptions(options,'Effects',['modFx','delay','reverb']) as unknown as Required<EffectsOptions>;
    if(!(options instanceof Effects) && !preservesEnums(options)) v=completeDefaults(v,canonicalDefaults<Required<EffectsOptions>>('song/'+this.schema.version+'/default',['effects']));
    const modFx=atValidationPath('Effects.modFx', () => v.modFx instanceof ModFX ? v.modFx.clone() : new ModFX(v.modFx,childSchema(this.schema,'modFx')));
    requireSchema(modFx,this.schema,'modFx','Effects.modFx');
    this.#schemaVersion=modFXVersions.get(modFx)!;
    this.#modFx=modFx;this.#delay=atValidationPath('Effects.delay', () => new Delay(v.delay));this.#reverb=atValidationPath('Effects.reverb', () => new Reverb(v.reverb));
    effectsVersions.set(this,this.#schemaVersion);
    exposeAccessors(this,['modFx','delay','reverb']);initialize(this,{});
    registerDomainInstance(this, Effects.prototype);
  }
  /** Independent copy of all effects, controls and EQ bands.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */ clone(): Effects { requireDomainInstance(this, Effects.prototype, validationAt('Effects.clone')); return new Effects(this); }
  /** @internal */ [cloneDomain](): Effects { return this.clone(); }
}
/** @internal Fixture/validation projection; presentation records are not public domain properties. */
export function effectStateOf(value: ModFX | Delay | Reverb): ModFXState | DelayState | ReverbState {
  if (value instanceof ModFX) {
    const type=value.type;
    return {type,depth:value.depth,frequency:value.frequency,width:value.width,reverbSend:value.reverbSend,eq:value.eq,display:{type:type.known?`${display.hex(type.value)} ${type.label}`:display.hex(type.value),
      depthFrequency:`${display.hex(value.depth)}:${display.hex(value.frequency)}`,width:display.hex(value.width),reverbSend:display.hex(value.reverbSend)}};
  }
  if (value instanceof Delay) return {timeLeft:value.timeLeft,timeRight:value.timeRight,feedback:value.feedback,width:value.width,reverbSend:value.reverbSend,eq:value.eq,display:{time:`${display.hex(value.timeLeft)}:${display.hex(value.timeRight)}`,
    feedback:display.hex(value.feedback),width:display.hex(value.width),reverbSend:display.hex(value.reverbSend)}};
  return {roomSize:value.roomSize,decay:value.decay,shimmer:value.shimmer,depth:value.depth,frequency:value.frequency,width:value.width,eq:value.eq,display:{roomSize:display.hex(value.roomSize),decayShimmer:`${display.hex(value.decay)}:${display.hex(value.shimmer)}`,
    depthFrequency:`${display.hex(value.depth)}:${display.hex(value.frequency)}`,width:display.hex(value.width)}};
}
/** @internal Reader bridge with explicit file-header schema context. */
export function effectsFromValues(values: EffectsState, schemaVersion: ModFXSchemaVersion): Effects {
  const v=validated('Effects',values);
  const mod=v.modFx;
  const modFx=new ModFX(preserveEnums({type:mod.type.value,depth:mod.depth,frequency:mod.frequency,width:mod.width,reverbSend:mod.reverbSend,eq:eqFromValues(mod.eq)}),{schemaVersion});
  const {display:delayDisplay,eq:delayEQ,...delay}=v.delay;
  const {display:reverbDisplay,eq:reverbEQ,...reverb}=v.reverb;
  return new Effects({modFx,delay:{...delay,eq:eqFromValues(delayEQ)},reverb:{...reverb,eq:eqFromValues(reverbEQ)}},{schemaVersion});
}
/** Numeric authoring inputs for an EQ band; all controls are required. @category Mixer and Effects */
export interface EQBandOptions {
  /** Known filter-type code. Use EQBand.resolveType for names. */
  readonly type: number;
  /** Known channel-mode code. Use EQBand.resolveMode for names. */
  readonly mode: number;
  /** Integer frequency from 20 through 15000 Hz. UI edit steps do not restrict authoring to even values. */
  readonly frequency: number;
  /** Decimal gain from -40 through 40 in hundredth increments. */
  readonly gain: number;
  /** Integer Q from 1 through 99; no additional physical-Q conversion is implied. */
  readonly q: number;
}
/** Three independently owned EQ bands. A profile supplies omitted band settings;
 * without one, all three complete bands are required. @category Mixer and Effects */
export type EQOptions = {
  readonly profile?: undefined;
  readonly lowBand: EQBandOptions | EQBand;
  readonly midBand: EQBandOptions | EQBand;
  readonly highBand: EQBandOptions | EQBand;
} | {
  /** Initialization role only; not retained as an editable property or assignment restriction. */
  readonly profile: 'instrument' | 'mixer' | 'modFX' | 'delay' | 'reverb';
  readonly lowBand?: Partial<EQBandOptions> | EQBand;
  readonly midBand?: Partial<EQBandOptions> | EQBand;
  readonly highBand?: Partial<EQBandOptions> | EQBand;
};
/** @internal Storage-shaped hydration, distinct from authoring options. */
export type EQBandState = S['eqs']['mix']['lowBand'];
/** @internal */
export type EQState = S['eqs']['mix'];
// Authoring range confirmed by the user and reviewed EQ extrema fixtures.
// Storage validation remains signed 16-bit hundredths for lossless hydration.
function requireEQGain(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < -40 || value > 40 || value !== Math.round(value * 100) / 100)
    throw validationError('EQBand.gain', 'a finite number from -40 through 40 in increments of 0.01');
}
function requireEQFrequency(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 20 || value > 15000)
    throw validationError('EQBand.frequency', 'an integer from 20 through 15000 Hz');
}
function requireEQQ(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 99)
    throw validationError('EQBand.q', 'an integer from 1 through 99');
}
const eqBandStates = new WeakMap<EQBand, () => EQBandState>();
/** @internal Exact storage projection for validation and future serialization. */
export function eqBandStateOf(band: EQBand): EQBandState {
  const state = eqBandStates.get(band);
  if (!state) throw validationError('EQBand','an EQBand instance');
  return state();
}
const hydrateEQBand = Symbol('hydrateEQBand');
const hydrateEQ = Symbol('hydrateEQ');
function eqBandDisplay(state: Pick<EQBandState, 'frequency'|'gainHundredths'|'q'|'type'|'mode'>): EQBandState['display'] {
  const gain = state.gainHundredths;
  return {frequency:String(state.frequency),gain:`${gain < 0 ? '-' : ''}${Math.floor(Math.abs(gain)/100).toString().padStart(2,'0')}.${(Math.abs(gain)%100).toString().padStart(2,'0')}`,
    q:String(state.q).padStart(2,'0'),type:state.type.label,mode:state.mode.label};
}
/** An editable EQ band with validated controls and named type/mode values.
 * @category Mixer and Effects
 * @remarks New and edited gain values accept -40 through 40 in increments of 0.01. Frequency authoring accepts integers from 20 through 15000 Hz; Q accepts integers from 1 through 99. Reads and clones preserve the full stored ranges.
 */
export class EQBand extends DomainObject {
  #state: EQBandState;
  /** Construct from five numeric settings; derived and storage-shaped inputs are rejected.
   * @remarks Copy an existing band, preserving unknown stored enum codes.
   */
  constructor(options: EQBandOptions);
  /** Copy an existing band, preserving unknown stored enum codes. */
  constructor(options: EQBand);
  constructor(options: EQBandOptions | EQBand) {
    assertDomainInput(options, 'EQBand');
    super();
    if (options instanceof EQBand) this.#state = immutableSnapshot(options.#state);
    else {
      const v = authoringOptions(options, 'EQBand', ['type','mode','frequency','gain','q']);
      if (typeof v.type !== 'number') throw validationError('EQBand.type', 'a known numeric filter-type code');
      if (typeof v.mode !== 'number') throw validationError('EQBand.mode', 'a known numeric channel-mode code');
      requireEQGain(v.gain);
      requireEQFrequency(v.frequency);
      requireEQQ(v.q);
      const type = atValidationPath('EQBand.type', () => EQBand.resolveType(v.type as number)), mode = atValidationPath('EQBand.mode', () => EQBand.resolveMode(v.mode as number));
      requireKnownEnum(type,'EQBand.type');requireKnownEnum(mode,'EQBand.mode');
      const state = {...v,type,mode,gainHundredths:Math.round(v.gain*100)} as unknown as EQBandState;
      this.#state = immutableSnapshot(validated('EQBand',{...state,display:eqBandDisplay(state)}));
    }
    eqBandStates.set(this,()=>this.#state);
    exposeAccessors(this,['type','mode','frequency','gain','q']);Object.freeze(this);
    registerDomainInstance(this, EQBand.prototype);
  }
  /** Resolve a code, canonical ID or exact filter-type label. Unknown numeric results cannot be authored. */
  static resolveType(input: number | string): EnumValue<typeof catalogs.eq_6_5_0_filter_type> {
    return resolveEnum(catalogs.eq_6_5_0_filter_type,input,validationAt('EQBand.resolveType'),31);
  }
  /** Resolve a code, canonical ID or exact channel-mode label. Unknown numeric results cannot be authored. */
  static resolveMode(input: number | string): EnumValue<typeof catalogs.eq_6_5_0_filter_mode> {
    return resolveEnum(catalogs.eq_6_5_0_filter_mode,input,validationAt('EQBand.resolveMode'),7);
  }
  /** Named filter type. Assign a known numeric code; use resolveType for IDs/labels.
   * @throws {@link M8ValidationError} for invalid or unknown codes; state is unchanged.
   */
  get type(): EQBandState['type'] { return this.#state.type; }
  set type(value: number) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 31)
      throw validationError('EQBand.type', 'a known numeric filter-type code');
    const type = atValidationPath('EQBand.type', () => EQBand.resolveType(value)); requireKnownEnum(type, 'EQBand.type');
    this.#set({type});
  }
  /** Named channel mode. Assign a known numeric code; use resolveMode for IDs/labels.
   * @throws {@link M8ValidationError} for invalid or unknown codes; state is unchanged.
   */
  get mode(): EQBandState['mode'] { return this.#state.mode; }
  set mode(value: number) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 7)
      throw validationError('EQBand.mode', 'a known numeric channel-mode code');
    const mode = atValidationPath('EQBand.mode', () => EQBand.resolveMode(value)); requireKnownEnum(mode, 'EQBand.mode');
    this.#set({mode});
  }
  /** Frequency in Hz. Assignment accepts integers 20–15000, without UI gesture-step restrictions.
   * @throws {@link M8ValidationError} for invalid input; stored outliers in other fields survive.
   */
  get frequency(): number { return this.#state.frequency; }
  set frequency(value: number) { requireEQFrequency(value); this.#set({frequency:value}); }
  /** Decimal gain. Assignment validates finite hundredth increments and authoring bounds before changing state.
   * @throws {@link M8ValidationError} for invalid gain; previous state remains unchanged.
   */
  get gain(): number { return this.#state.gain; }
  set gain(value: number) {
    requireEQGain(value);
    const state = {...this.#state,gain:value,gainHundredths:Math.round(value*100)};
    try { this.#state = immutableSnapshot(validated('EQBand',{...state,display:eqBandDisplay(state)})); }
    catch(error) {
      if (error instanceof M8ValidationError && validationLocation(error) === 'EQBand.gainHundredths')
        throw validationError('EQBand.gain','a finite number from -40 through 40 in increments of 0.01', {cause: error});
      throw error;
    }
  }
  /** Q value. Assignment accepts integers 1–99.
   * @throws {@link M8ValidationError} for invalid input; stored outliers in other fields survive.
   */
  get q(): number { return this.#state.q; }
  set q(value: number) { requireEQQ(value); this.#set({q:value}); }
  #set(changes: Partial<Pick<EQBandState, 'type'|'mode'|'frequency'|'q'>>): void {
    const state = {...this.#state, ...changes};
    this.#state = immutableSnapshot(validated('EQBand', {...state, display:eqBandDisplay(state)}));
  }
  /** Independently copy all stored values, including unknown enum codes.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): EQBand { requireDomainInstance(this, EQBand.prototype, validationAt('EQBand.clone')); return new EQBand(this); }
  /** @internal */
  [cloneDomain](): EQBand { return this.clone(); }
  /** @internal */
  static [hydrateEQBand](values: EQBandState): EQBand {
    const state = validated('EQBand',values);
    const band = new EQBand({type:0,mode:0,frequency:20,gain:0,q:1});
    band.#state = immutableSnapshot({...state,display:eqBandDisplay(state)});return band;
  }
}
const eqInstances = new WeakSet<EQ>();
function copyOwnedEQ(value: EQ, path: string): EQ {
  if (!(value instanceof EQ) || !eqInstances.has(value)) throw validationError(path, 'an EQ instance; construct options with new EQ first');
  try {
    return eqFromValues({lowBand:eqBandStateOf(value.lowBand),midBand:eqBandStateOf(value.midBand),highBand:eqBandStateOf(value.highBand)});
  } catch (error) {
    if (error instanceof M8ValidationError) throw rebaseValidationError(error, path);
    throw error;
  }
}
function copyOwnedEQBand(value: EQBand, path: string): EQBand {
  if (!(value instanceof EQBand) || !eqBandStates.has(value))
    throw validationError(path, 'an EQBand instance; construct options with new EQBand first');
  return EQBand[hydrateEQBand](eqBandStateOf(value));
}
function ownedDefaultEQ(value: Partial<EQOptions> | EQ | undefined, profile: 'instrument'|'mixer'|'modFX'|'delay'|'reverb'): EQ {
  if(value instanceof EQ) return new EQ(value);
  const input=value===undefined?{}:authoringOptions(value,'EQ',['profile','lowBand','midBand','highBand']);
  return new EQ({...input,profile:input.profile===undefined?profile:input.profile} as EQOptions);
}
/** One EQ with three independently owned, replaceable bands. Song.eqs contains 128 instrument EQs.
 * @category Mixer and Effects
 */
export class EQ extends DomainObject {
  #lowBand: EQBand;
  #midBand: EQBand;
  #highBand: EQBand;
  /** Owned low band. Assign an EQBand to install an independent, lossless copy.
   * Invalid input leaves the existing band unchanged. Prior references remain detached.
   * Plain options must first be constructed with new EQBand(...).
   */
  get lowBand(): EQBand { return this.#lowBand; }
  set lowBand(value: EQBand) { this.#lowBand=copyOwnedEQBand(value,'EQ.lowBand'); }
  /** Owned mid band. Assignment validates and independently copies an EQBand,
   * preserving stored outliers. Invalid input leaves the existing band unchanged.
   */
  get midBand(): EQBand { return this.#midBand; }
  set midBand(value: EQBand) { this.#midBand=copyOwnedEQBand(value,'EQ.midBand'); }
  /** Owned high band. Assignment validates and independently copies an EQBand,
   * preserving stored outliers. Invalid input leaves the existing band unchanged.
   */
  get highBand(): EQBand { return this.#highBand; }
  set highBand(value: EQBand) { this.#highBand=copyOwnedEQBand(value,'EQ.highBand'); }
  /** Construct three independent bands. A profile completes missing/undefined
   * fields from verified M8 defaults; explicit values validate normally.
   * Existing EQ and EQBand instances copy losslessly without applying defaults.
   */
  constructor(options: EQOptions) {
    assertDomainInput(options, 'EQ');
    super();
    const v = options instanceof EQ ? options : authoringOptions(options,'EQ',['profile','lowBand','midBand','highBand']);
    const profile = v instanceof EQ ? undefined : v.profile;
    if (profile !== undefined && (typeof profile !== 'string' || !['instrument','mixer','modFX','delay','reverb'].includes(profile)))
      throw validationError('EQ.profile', 'instrument, mixer, modFX, delay or reverb');
    const defaults = profile === undefined ? undefined : eqDefaultData(profile as string);
    const band = (name: 'lowBand'|'midBand'|'highBand') => {
      try {
        const value = v[name];
        if (value instanceof EQBand) return value.clone();
        if (!defaults) return new EQBand(value as EQBandOptions);
        const input = value === undefined ? {} : authoringOptions(value, 'EQBand', ['type','mode','frequency','gain','q']);
        const complete = {...defaults[name]};
        for (const key of ['type','mode','frequency','gain','q'] as const)
          if (input[key] !== undefined) complete[key] = input[key] as number;
        return new EQBand(complete);
      }
      catch(error) {
        if(error instanceof M8ValidationError) throw rebaseValidationError(error, `EQ.${name}`);
        throw error;
      }
    };
    this.#lowBand=band('lowBand');this.#midBand=band('midBand');this.#highBand=band('highBand');
    exposeAccessors(this,['lowBand','midBand','highBand']);eqInstances.add(this);Object.freeze(this);
    registerDomainInstance(this, EQ.prototype);
  }
  /** Independently copy all three bands without normalizing stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): EQ { requireDomainInstance(this, EQ.prototype, validationAt('EQ.clone')); return new EQ(this); }
  /** @internal */
  [cloneDomain](): EQ { return this.clone(); }
  /** @internal */
  static [hydrateEQ](values: EQState): EQ {
    const state=validated('EQ',values);
    return new EQ({lowBand:EQBand[hydrateEQBand](state.lowBand),midBand:EQBand[hydrateEQBand](state.midBand),highBand:EQBand[hydrateEQBand](state.highBand)});
  }
}
/** @internal */
export function eqFromValues(values: EQState | EQ): EQ { return values instanceof EQ ? values.clone() : EQ[hydrateEQ](values); }
/** @internal */
export function eqBandFromValues(values: EQBandState): EQBand { return EQBand[hydrateEQBand](values); }
/** Authoring options contain only editable state. Undefined uses the default. */
/** Editable ScaleInterval constructor inputs. Undefined uses the documented default.
 * @category Scales
 */
export interface ScaleIntervalOptions {
  /** Whether this scale interval is enabled. Defaults to true. */
  readonly enabled?: boolean;
  /** Offset in semitones, in 0.01 increments; -24 through 24. Defaults to zero. */
  readonly offset?: number;
}
/** Editable Scale constructor inputs; derived fields and metadata are not options.
 * @category Scales
 */
export interface ScaleOptions {
  /** ASCII name, at most 16 bytes without NUL. Defaults to CHROMATIC; empty is allowed. */
  readonly name?: string;
  /** Reference tuning from 420 through 460 Hz in 0.01 increments. Defaults to 440. */
  readonly tune?: number;
  /** Exactly twelve present note options, copied on construction. Omission creates twelve enabled, zero-offset ScaleIntervals. */
  readonly intervals?: readonly ScaleIntervalOptions[];
}
export type ScaleIntervalState = Readable<ScaleView>['intervals'][number];
export type ScaleState = Readable<ScaleView>;
// Official manual, Scale View (printed page 28): -24.00 through +24.00.
function requireScaleIntervalOffset(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < -24 || value > 24 || value !== Math.round(value * 100) / 100)
    throw validationError('ScaleInterval.offset', 'a finite number from -24 through 24 semitones in increments of 0.01');
}
// User-confirmed Scale View limits on firmware 6.6.3C.
function requireScaleTuning(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 420 || value > 460 || value !== Math.round(value * 100) / 100)
    throw validationError('Scale.tune', 'a finite number from 420 through 460 Hz in increments of 0.01');
}
const hydrateScaleInterval = Symbol('hydrateScaleInterval');
const hydrateScale = Symbol('hydrateScale');
const scaleState = Symbol('scaleState');
function validateScaleIntervalIndex(index: number, path: ValidationLocation): void {
  if (!Number.isInteger(index) || index < 0 || index >= collectionSizes.Scale.intervals)
    throw validationError(path, `an integer from 0 through ${collectionSizes.Scale.intervals - 1}`);
}

function intervalStorageOffset(offset: number): number { return Math.round(offset * 100); }
function scaleIntervalStateOf(note: ScaleInterval): ScaleIntervalState {
  return {enabled: note.enabled, offset: note.offset, offsetHundredths: intervalStorageOffset(note.offset), display: {enabled: note.enabledDisplay, offset: note.offsetDisplay}};
}
/** Internal storage projection; not exported from the package entry point. @internal */
export function scaleStateOf(scale: Scale): ScaleState { return scale[scaleState](); }
/** @internal Writer input validation and detached storage projection. */
export function scaleWriteState(scale: Scale): ScaleState {
  requireDomainInstance(scale,Scale.prototype,validationAt('writeScale','scale'));
  return Scale.prototype[scaleState].call(scale);
}
// Keep the existing enumerable public snapshot surface, with implementation in
// ordinary class accessors. Private storage is never copied by reflection.
function exposeAccessors(target: object, keys: readonly string[]) {
  const prototype = Object.getPrototypeOf(target);
  for (const key of keys) {
    let owner = prototype;
    while (!Object.getOwnPropertyDescriptor(owner, key)) owner = Object.getPrototypeOf(owner);
    Object.defineProperty(target, key, {...Object.getOwnPropertyDescriptor(owner, key), enumerable: true});
  }
}
function authoringOptions(value: unknown, name: ValidationLocation, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw validationError(name, 'an options object');
  for (const key of Reflect.ownKeys(value)) if (typeof key !== 'string' || !keys.includes(key)) throw validationError(validationProperty(name, key), 'an editable option');
  return Object.fromEntries(keys.map(key => {
    const child = (value as Record<string, unknown>)[key];
    assertDomainInput(child, validationChild(name, key));
    return [key, child];
  }));
}
/** One scale interval's enabled state and tuning offset, not an absolute MIDI pitch or sequencer event.
 * @category Scales
 * @remarks Only enabled and offset are editable. New offsets are limited to -24 through 24; copying existing intervals preserves stored offsets outside that range. Enablement edits never normalize the offset. Display getters are derived; integer storage conversion is internal.
 * @example
 * const note = new ScaleInterval({ enabled: true, offset: 0.25 });
 * console.log(note.offsetDisplay); // "00.25"
 */
export class ScaleInterval extends DomainObject {
  #enabled = true;
  #offset = 0;
  /** Construct an independent ScaleInterval. Missing or undefined values use defaults.
   * @param options - Editable inputs; false and zero are preserved.
   * @throws {@link M8ValidationError} if any supplied value or option is invalid.
   */
  constructor(options: ScaleIntervalOptions = {}) {
    assertDomainInput(options, 'ScaleInterval');
    super();
    const v = options instanceof ScaleInterval ? {enabled: options.enabled, offset: options.offset}
      : authoringOptions(options, 'ScaleInterval', ['enabled', 'offset']);
    const defaults = defaultData('scale', selectSchema('scale', undefined, 'ScaleInterval').version).intervals[0]!;
    const offset = v.offset === undefined ? defaults.offset : v.offset;
    if (!(options instanceof ScaleInterval)) requireScaleIntervalOffset(offset);
    this.#update(v.enabled === undefined ? defaults.enabled : v.enabled, offset);
    exposeAccessors(this, ['enabled', 'offset', 'enabledDisplay', 'offsetDisplay']);
    Object.freeze(this);
    registerDomainInstance(this, ScaleInterval.prototype);
  }
  #update(enabled: unknown, offset: unknown) {
    if (typeof offset !== 'number') throw validationError('ScaleInterval.offset', 'a finite number');
    try { validateConstructor('ScaleInterval', {enabled, offset, offsetHundredths: intervalStorageOffset(offset), display: {enabled: this.enabledDisplay, offset: this.offsetDisplay}}); }
    catch (error) {
      if (error instanceof M8ValidationError && validationLocation(error) === 'ScaleInterval.offsetHundredths') throw validationError('ScaleInterval.offset', 'a number from -327.68 through 327.67 semitones in increments of 0.01', {cause: error});
      throw error;
    }
    this.#enabled = enabled as boolean; this.#offset = offset;
  }
  /** Read-only participation state. Use enable() or disable() to edit. */
  get enabled(): boolean { return this.#enabled; }
  /** Enable this interval without changing its tuning offset. Repeated calls keep it enabled. */
  enable(): void { this.#update(true, this.#offset); }
  /** Disable this interval without changing its tuning offset. Repeated calls keep it disabled. */
  disable(): void { this.#update(false, this.#offset); }
  /** Offset in semitones, in 0.01 increments from -24 through 24. Invalid assignment leaves state unchanged. */
  get offset(): number { return this.#offset; }
  set offset(value: number) { requireScaleIntervalOffset(value); this.#update(this.#enabled, value); }
  /** Read-only M8 enabled-state text: ON or --. */
  get enabledDisplay(): "ON" | "--" { return this.enabled ? 'ON' : '--'; }
  /** Read-only signed hundredths text; null when the note is disabled. */
  get offsetDisplay(): string | null {
    const value = intervalStorageOffset(this.#offset);
    return this.enabled ? `${value < 0 ? '-' : ''}${Math.floor(Math.abs(value) / 100).toString().padStart(2, '0')}.${(Math.abs(value) % 100).toString().padStart(2, '0')}` : null;
  }
  /** Return a new ScaleInterval with the same values and independent editable state.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): ScaleInterval { requireDomainInstance(this, ScaleInterval.prototype, validationAt('ScaleInterval.clone')); return new ScaleInterval(this); }
  /** @internal Validate storage independently of the authoring range. */
  static [hydrateScaleInterval](values: ScaleIntervalState): ScaleInterval {
    const v = validated('ScaleInterval', values);
    const interval = new ScaleInterval(); interval.#update(v.enabled, v.offset); return interval;
  }
  /** @internal */
  [cloneDomain](): ScaleInterval { return this.clone(); }
}
/** A twelve-note Scale, standalone or embedded in a Song.
 * @category Scales
 * @remarks Supports defaulted creation, validated editing and independent cloning.
 * Use writeScale() to serialize edits. Original source bytes remain provenance.
 * @example
 * const scale = new Scale({ name: 'CUSTOM', tune: 442 });
 * scale.intervals[0].offset = 0.25;
 * const copy = scale.clone();
 */
export class Scale extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #name: string | null = 'CHROMATIC';
  #tuningOffset = 0;
  #highBits = 0;
  #notes: readonly ScaleInterval[];
  #metadata: FileMetadata<'scale'> = metadata('scale');
  /** Create a Scale, using defaults for omitted/undefined options.
   * @param options - Editable properties or an existing Scale whose content is copied.
   * @remarks Defaults: CHROMATIC, 440 Hz, twelve enabled notes with zero offsets.
   * Passing an existing Scale copies content without source metadata; use clone() to retain provenance.
   * @throws {@link M8ValidationError} for invalid inputs, unknown options or a non-twelve-note collection.
   */
  constructor(options: ScaleOptions | Scale = {}, schema?: SchemaOptions) {
    assertDomainInput(options, 'Scale');
    super(); bindSchema(this,'scale',schema,'Scale',options instanceof Scale?options:undefined);
    const v = options instanceof Scale ? {name: options.name, tune: options.tune, intervals: options.intervals}
      : authoringOptions(options, 'Scale', ['name', 'tune', 'intervals']);
    const defaults = defaultData('scale', this.schema.version);
    const name = v.name === undefined ? defaults.name : v.name;
    if (typeof name !== 'string' && !(options instanceof Scale && name === null)) throw validationError('Scale.name', 'a string');
    const tuning = v.tune === undefined ? defaults.tune : v.tune;
    if (!(options instanceof Scale)) requireScaleTuning(tuning);
    if (typeof tuning !== 'number') throw validationError('Scale.tune', 'a finite number');
    const count = collectionSizes.Scale.intervals;
    const inputs = v.intervals === undefined ? defaults.intervals : v.intervals;
    if (!Array.isArray(inputs) || inputs.length !== count) throw validationError('Scale.intervals', `exactly ${count} intervals`);
    this.#notes = Object.freeze(Array.from({length: count}, (_, i) => {
      if (!Object.prototype.hasOwnProperty.call(inputs, i) || inputs[i] === undefined) throw validationError(`Scale.intervals[${i}]`, 'a present ScaleIntervalOptions object');
      try { return new ScaleInterval(inputs[i]); }
      catch (error) { if (error instanceof M8ValidationError) throw rebaseValidationError(error, `Scale.intervals[${i}]`); throw error; }
    }));
    this.#update(name, tuning, options instanceof Scale ? options.#tuningOffset : tuning - 440);
    if (options instanceof Scale) { this.#highBits = options.#highBits; transferScaleEncoding(options,this); }
    exposeAccessors(this, ['name', 'tune', 'intervals', 'tuneDisplay', 'metadata']);
    Object.freeze(this);
    registerDomainInstance(this, Scale.prototype);
  }
  #update(name: unknown, tuningHz: unknown, offset: number) {
    try { validateConstructor('Scale', {name, tuningHz, tuningOffsetHz: offset, enabledNotes: this.#enabledNotes, intervals: this.#notes.map(scaleIntervalStateOf), display: {tuning: this.tuneDisplay}}); }
    catch (error) {
      if (error instanceof M8ValidationError && ['Scale.tuningOffsetHz', 'Scale.tuningHz'].includes(validationLocation(error))) throw validationError('Scale.tune', error.expected, {cause: error});
      throw error;
    }
    this.#name = name as string | null; this.#tuningOffset = offset;
  }
  /** Scale name; at most 16 ASCII bytes without NUL. Null can represent an undecodable loaded name. Invalid assignment leaves state unchanged. */
  get name(): string | null { return this.#name; }
  set name(value: string | null) { this.#update(value, this.tune, this.#tuningOffset); }
  /** Reference tuning in Hz. Assignments require 420 through 460 in 0.01 increments; invalid edits leave state unchanged. Reads and copies preserve stored tuning outside these authoring limits or precision. */
  get tune(): number { return 440 + this.#tuningOffset; }
  set tune(value: number) {
    requireScaleTuning(value);
    this.#update(this.#name, value, value - 440);
  }
  get #enabledNotes(): number { return this.#notes.reduce((mask, note, i) => mask | (note.enabled ? 1 << i : 0), this.#highBits); }
  /** The twelve independently owned ScaleIntervals in Scale View order. Entries and length cannot be replaced; ScaleInterval properties remain editable. */
  get intervals(): FixedTuple<ScaleInterval, typeof collectionSizes.Scale.intervals> { return this.#notes as FixedTuple<ScaleInterval, typeof collectionSizes.Scale.intervals>; }
  /** Return the contextual M8 Scale View row label, such as E or F#.
   * @param index - Zero-based interval row, from 0 through 11.
   * @param key - Numeric chromatic key, from 0 (C) through 11 (B).
   * @remarks Labels rotate by key and wrap after B. Enabled state and tuning offsets
   * do not change the row label. The key remains caller context, not Scale state.
   * @throws {@link M8ValidationError} for an invalid index or key, including unknown key codes.
   * @example
   * const scale = new Scale();
   * scale.noteDisplay(2, 4); // F# (row 2 in key E)
   */
  noteDisplay(index: number, key: number): string {
    validateScaleIntervalIndex(index, validationAt('Scale.noteDisplay', 'index'));
    const keys = catalogs.project_6_5_0_scale_key;
    if (!Number.isInteger(key) || !Object.prototype.hasOwnProperty.call(keys, key))
      throw validationError(validationAt('Scale.noteDisplay', 'key'), 'an integer key from 0 (C) through 11 (B)');
    return keys[String((index + key) % collectionSizes.Scale.intervals) as keyof typeof keys].label;
  }
  /** Read-only reference tuning text in Hz, formatted to two decimal places. */
  get tuneDisplay(): string { return this.tune.toFixed(2); }
  /** @internal */
  [scaleState](): ScaleState {
    return transferScaleEncoding(this, {name: this.name, tuningHz: this.tune, tuningOffsetHz: this.#tuningOffset, enabledNotes: this.#enabledNotes, intervals: this.#notes.map(scaleIntervalStateOf), display: {tuning: this.tuneDisplay}});
  }
  /** Read-only provenance. A newly constructed Scale has no original source or schema version. */
  get metadata(): FileMetadata<'scale'> { return this.#metadata; }
  /** Return an independent editable copy retaining original provenance, unknown mask bits and stored tuning precision.
   * @remarks ScaleIntervals are copied. Source-byte access remains defensive; source bytes still describe the original file, not current edits.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Scale { requireDomainInstance(this, Scale.prototype, validationAt('Scale.clone')); return Scale[hydrateScale](scaleStateOf(this), this.metadata,{schemaVersion:this.schema.version}); }
  /** @internal */
  [cloneDomain](): Scale { return this.clone(); }
  /** @internal */
  static [hydrateScale](values: ScaleState, options?: MetadataOptions, schema?: SchemaOptions): Scale {
    const v = validated('Scale', values);
    v.intervals.forEach(n => validateConstructor('ScaleInterval', n));
    const result = new Scale({name: v.name ?? '', intervals: v.intervals.map(n => ScaleInterval[hydrateScaleInterval](n))}, schema ?? (options?.schemaVersion ? {schemaVersion:options.schemaVersion} : undefined));
    result.#name = v.name; result.#tuningOffset = v.tuningOffsetHz; result.#highBits = v.enabledNotes & 0xf000;
    result.#metadata = metadata('scale', options);
    return transferScaleEncoding(v,result);
  }
}
/** Internal reader bridge, not exported from the package entry point. */
export function scaleFromValues(values: ScaleState, options?: MetadataOptions, schema?: SchemaOptions): Scale { return Scale[hydrateScale](values, options, schema); }
/** Required RGB constructor inputs. Components are integer bytes, from 0 through 255.
 * @category Themes
 */
export interface ColorOptions {
  /** Red component, from 0 through 255. */
  readonly r: number;
  /** Green component, from 0 through 255. */
  readonly g: number;
  /** Blue component, from 0 through 255. */
  readonly b: number;
}
/** Byte-scaled HSV channels used by the M8 Theme editor, not degrees or percentages.
 * @category Themes
 */
export interface HSVValues {
  /** Hue byte, from 0 through 255. */
  readonly h: number;
  /** Saturation byte, from 0 through 255. */
  readonly s: number;
  /** Brightness byte, from 0 through 255. */
  readonly v: number;
}
/** @internal */
export type ColorState = Readable<ThemeView>['colors']['background'];
/** @internal */
export type ThemeState = Readable<ThemeView>;
/** Internal complete state used by generated validation and fixture comparisons. @internal */
export function colorStateOf(color: Color): ColorState {
  return {r: color.r, g: color.g, b: color.b, hex: `#${display.hex(color.r)}${display.hex(color.g)}${display.hex(color.b)}`,
    display: {r: display.hex(color.r), g: display.hex(color.g), b: display.hex(color.b)}};
}
const colorInstances = new WeakSet<object>();
/** An editable RGB color with validated RGB and HSV editing.
 * @category Themes
 * @remarks Component assignments validate in JavaScript and TypeScript before changing state.
 * Use display.hex for individual channel formatting.
 */
export class Color extends DomainObject {
  #r = 0;
  #g = 0;
  #b = 0;
  /** Copy three required RGB values into an independent Color.
   * @param values - Integer r, g and b components; an existing Color is also accepted.
   * @throws {@link M8ValidationError} for missing, unknown or invalid inputs.
   */
  constructor(values: ColorOptions) {
    assertDomainInput(values, 'Color');
    super();
    const v = values instanceof Color ? {r: values.r, g: values.g, b: values.b}
      : authoringOptions(values, 'Color', ['r', 'g', 'b']);
    this.#update(v.r, v.g, v.b);
    colorInstances.add(this);
    exposeAccessors(this, ['r', 'g', 'b', 'hsv']);
    Object.freeze(this);
    registerDomainInstance(this, Color.prototype);
  }
  #update(r: unknown, g: unknown, b: unknown) {
    validateConstructor('Color', {...colorStateOf(this), r, g, b});
    this.#r = r as number; this.#g = g as number; this.#b = b as number;
  }
  /** Red byte, 0–255. Invalid assignment leaves this Color unchanged. */
  get r(): number { return this.#r; }
  set r(value: number) { this.#update(value, this.#g, this.#b); }
  /** Green byte, 0–255. Invalid assignment leaves this Color unchanged. */
  get g(): number { return this.#g; }
  set g(value: number) { this.#update(this.#r, value, this.#b); }
  /** Blue byte, 0–255. Invalid assignment leaves this Color unchanged. */
  get b(): number { return this.#b; }
  set b(value: number) { this.#update(this.#r, this.#g, value); }
  /** A frozen HSV snapshot derived from the current RGB bytes.
   * @remarks Uses byte-scaled channels, not degrees or percentages. Achromatic colors
   * have h=0 and s=0. Conversion is quantized: this can differ from inputs passed to
   * setHSV. RGB stays canonical; M8's transient HSV editor state is not retained.
   */
  get hsv(): HSVValues {
    const r = this.#r, g = this.#g, b = this.#b;
    const v = Math.max(r, g, b), delta = v - Math.min(r, g, b);
    if (delta === 0) return Object.freeze({h: 0, s: 0, v});
    const h = r === v ? Math.trunc(43 * (g - b) / delta)
      : g === v ? 85 + Math.trunc(43 * (b - r) / delta)
      : 171 + Math.trunc(43 * (r - g) / delta);
    return Object.freeze({h: (h + 256) % 256, s: Math.floor(255 * delta / v), v});
  }
  /** Validate a complete HSV triple and replace all RGB channels atomically.
   * @param values - Required h, s and v integer bytes, each from 0 through 255.
   * @throws {@link M8ValidationError} for missing, unknown, wrongly typed or out-of-range inputs.
   * @remarks No input clamping or coercion. Conversion uses the integer /255 rule
   * supported by firmware 6.6.3C fixtures, with intermediate truncation. Converted
   * RGB bytes are quantized; reading hsv afterward need not return the input triple.
   * No file is written, and original source bytes remain unchanged.
   * @example color.setHSV({h: 0x80, s: 0x80, v: 0xc0}); // RGB 5F/C0/BF
   */
  setHSV(values: HSVValues): void {
    const input = authoringOptions(values, validationAt('Color.setHSV'), ['h', 's', 'v']);
    for (const key of ['h', 's', 'v']) {
      const value = input[key];
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 255)
        throw validationError(validationAt('Color.setHSV',key), 'an integer from 0 through 255');
    }
    const {h, s, v} = input as unknown as HSVValues;
    if (s === 0) { this.#update(v, v, v); return; }
    // Evidence and limits: m8-lib/docs/research/THEME_VIEW.md, fixtures A/B/C.
    const sector = Math.floor(h / 43), remainder = 6 * (h % 43);
    const p = Math.floor(v * (255 - s) / 255);
    const q = Math.floor(v * (255 - Math.floor(s * remainder / 255)) / 255);
    const t = Math.floor(v * (255 - Math.floor(s * (255 - remainder) / 255)) / 255);
    const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][sector]!;
    this.#update(r, g, b);
  }
  /** Return an independent Color with the current component values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Color { requireDomainInstance(this, Color.prototype, validationAt('Color.clone')); return new Color(this); }
  /** @internal */
  [cloneDomain](): Color { return this.clone(); }
}
const themeColorRoles = ['background', 'textEmpty', 'textInfo', 'textDefault', 'textValue', 'textTitles', 'playMarkers', 'cursor', 'selection', 'scopeSlider', 'meterLow', 'meterMid', 'meterPeak'] as const;
/** Partial top-level RGB inputs for a Theme. Omitted roles/channels use their canonical M8 defaults; Color instances are copied whole.
 * @category Themes
 */
export interface ThemeOptions {
  /** Background RGB components. */
  readonly background?: Partial<ColorOptions> | Color;
  /** Empty text RGB components. */
  readonly textEmpty?: Partial<ColorOptions> | Color;
  /** Informational text RGB components. */
  readonly textInfo?: Partial<ColorOptions> | Color;
  /** Default text RGB components. */
  readonly textDefault?: Partial<ColorOptions> | Color;
  /** Value text RGB components. */
  readonly textValue?: Partial<ColorOptions> | Color;
  /** Title text RGB components. */
  readonly textTitles?: Partial<ColorOptions> | Color;
  /** Play markers RGB components. */
  readonly playMarkers?: Partial<ColorOptions> | Color;
  /** Cursor RGB components. */
  readonly cursor?: Partial<ColorOptions> | Color;
  /** Selection RGB components. */
  readonly selection?: Partial<ColorOptions> | Color;
  /** Scope and slider RGB components. */
  readonly scopeSlider?: Partial<ColorOptions> | Color;
  /** Low meter RGB components. */
  readonly meterLow?: Partial<ColorOptions> | Color;
  /** Mid meter RGB components. */
  readonly meterMid?: Partial<ColorOptions> | Color;
  /** Peak meter RGB components. */
  readonly meterPeak?: Partial<ColorOptions> | Color;
}
type ThemeRGBState = Record<(typeof themeColorRoles)[number], ColorOptions>;
const themeWriterState = Symbol('themeWriterState');
/** A portable Theme with thirteen fixed named colors and editable RGB channels.
 * @category Themes
 * @remarks Color roles cannot be added or removed. Color assignment copies independently; channels are editable.
 * Use writeTheme() to serialize current RGB values. Original-file bytes remain provenance.
 */
export class Theme extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #colors: Record<(typeof themeColorRoles)[number], Color>;
  #setColor(role: (typeof themeColorRoles)[number], value: Color): void {
    if(!colorInstances.has(value)) throw validationError(`Theme.${role}`,"a Color instance");
    const next=new Color(value);
    this.#colors={...this.#colors,[role]:next};
  }
  /** Read-only original-file provenance; source bytes are defensive copies. */
  declare readonly metadata: FileMetadata<'theme'>;
  /** Background color. Edit its channels or assign a Color to install an independent copy. */
  get background(): Color { return this.#colors.background; }
  set background(value: Color) { this.#setColor('background',value); }
  /** Empty text color. Edit its channels or assign a Color to install an independent copy. */
  get textEmpty(): Color { return this.#colors.textEmpty; }
  set textEmpty(value: Color) { this.#setColor('textEmpty',value); }
  /** Informational text color. Edit its channels or assign a Color to install an independent copy. */
  get textInfo(): Color { return this.#colors.textInfo; }
  set textInfo(value: Color) { this.#setColor('textInfo',value); }
  /** Default text color. Edit its channels or assign a Color to install an independent copy. */
  get textDefault(): Color { return this.#colors.textDefault; }
  set textDefault(value: Color) { this.#setColor('textDefault',value); }
  /** Value text color. Edit its channels or assign a Color to install an independent copy. */
  get textValue(): Color { return this.#colors.textValue; }
  set textValue(value: Color) { this.#setColor('textValue',value); }
  /** Title text color. Edit its channels or assign a Color to install an independent copy. */
  get textTitles(): Color { return this.#colors.textTitles; }
  set textTitles(value: Color) { this.#setColor('textTitles',value); }
  /** Play markers color. Edit its channels or assign a Color to install an independent copy. */
  get playMarkers(): Color { return this.#colors.playMarkers; }
  set playMarkers(value: Color) { this.#setColor('playMarkers',value); }
  /** Cursor color. Edit its channels or assign a Color to install an independent copy. */
  get cursor(): Color { return this.#colors.cursor; }
  set cursor(value: Color) { this.#setColor('cursor',value); }
  /** Selection color. Edit its channels or assign a Color to install an independent copy. */
  get selection(): Color { return this.#colors.selection; }
  set selection(value: Color) { this.#setColor('selection',value); }
  /** Scope and slider color. Edit its channels or assign a Color to install an independent copy. */
  get scopeSlider(): Color { return this.#colors.scopeSlider; }
  set scopeSlider(value: Color) { this.#setColor('scopeSlider',value); }
  /** Low meter color. Edit its channels or assign a Color to install an independent copy. */
  get meterLow(): Color { return this.#colors.meterLow; }
  set meterLow(value: Color) { this.#setColor('meterLow',value); }
  /** Mid meter color. Edit its channels or assign a Color to install an independent copy. */
  get meterMid(): Color { return this.#colors.meterMid; }
  set meterMid(value: Color) { this.#setColor('meterMid',value); }
  /** Peak meter color. Edit its channels or assign a Color to install an independent copy. */
  get meterPeak(): Color { return this.#colors.meterPeak; }
  set meterPeak(value: Color) { this.#setColor('meterPeak',value); }
  /** Create a default Theme, override selected RGB channels, or copy an existing Theme.
   * @param values - Optional named partial RGB inputs or Color instances. Omitted or undefined roles/channels retain M8 defaults; zero is preserved. Standalone Color still requires complete RGB inputs.
   * @param schema - Optional registered schema selection. Copies retain context, without copying provenance.
   * @throws {@link M8ValidationError} when color roles, components or metadata are invalid.
   */
  constructor(values: ThemeOptions | Theme = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Theme');
    super(); bindSchema(this,'theme',schema,'Theme',values instanceof Theme?values:undefined);
    const inputs = values instanceof Theme
      ? Object.fromEntries(themeColorRoles.map(key => [key, values[key]]))
      : authoringOptions(values, 'Theme', themeColorRoles);
    const defaults = defaultData('theme', this.schema.version);
    const colors = Object.fromEntries(themeColorRoles.map(key => {
      const input = inputs[key];
      if (input instanceof Color)
        return [key, atValidationPath(validationAt('Theme',key), () => new Color(input))];
      const supplied = input === undefined ? {} : authoringOptions(input, `Theme.${key}`, ['r', 'g', 'b']);
      const complete = Object.fromEntries((['r', 'g', 'b'] as const).map(channel =>
        [channel, supplied[channel] === undefined ? defaults[key][channel] : supplied[channel]]));
      return [key, atValidationPath(validationAt('Theme',key), () => new Color(complete as unknown as ColorOptions))];
    }));
    this.#colors=colors as Record<(typeof themeColorRoles)[number], Color>;
    exposeAccessors(this, [...themeColorRoles]);
    initialize(this, {metadata: metadata('theme', constructionSources.get(values))});
    transferThemeEncoding(values, this);
    registerDomainInstance(this, Theme.prototype);
  }
  /** @internal Detached RGB projection; no HSV conversion. */
  [themeWriterState](): ThemeRGBState {
    return Object.fromEntries(themeColorRoles.map(key=>[key,colorStateOf(this.#colors[key])])) as unknown as ThemeRGBState;
  }
  /** Return an independent Theme and Colors, retaining original-file provenance and private encoding.
   * @remarks Editing a clone never updates its source bytes or the original Theme.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Theme { requireDomainInstance(this, Theme.prototype, validationAt('Theme.clone')); return themeFromValues(this, this.metadata); }
  /** @internal */
  [cloneDomain](): Theme { return this.clone(); }
}
/** @internal Reader and clone provenance bridge. */
export function themeFromValues(values: ThemeOptions | Theme, source:MetadataOptions):Theme { const snapshot=metadata('theme',source); return transferThemeEncoding(values,new Theme(withSource(values,snapshot),snapshot.schemaVersion?{schemaVersion:snapshot.schemaVersion}:undefined)); }
/** Instrument types with filter, amplifier and mixer controls. @category Instruments */
export type AudioInstrumentType = 'sampler' | 'wavsynth' | 'macrosynth' | 'fm_synth' | 'hypersynth' | 'external';
/** Numeric constructor inputs for an instrument filter. @category Instruments */
export interface FilterParametersOptions {
  /** Stored filter type code. */
  readonly type?: number;
  /** Filter cutoff byte. */
  readonly cutoff?: number;
  /** Filter resonance byte. */
  readonly resonance?: number;
}
/** Numeric constructor inputs for an instrument amplifier. @category Instruments */
export interface AmplifierParametersOptions {
  /** Amplification byte. */
  readonly amount?: number;
  /** Stored limiter type code. */
  readonly limit?: number;
  /** Stored pan byte. */
  readonly pan?: number;
}
/** Numeric constructor inputs for instrument levels and sends. @category Instruments */
export interface MixerParametersOptions {
  /** Dry level byte. */
  readonly dry?: number;
  /** ModFX send byte. */
  readonly modFx?: number;
  /** Delay send byte. */
  readonly delay?: number;
  /** Reverb send byte. */
  readonly reverb?: number;
}
type FilterChoice<O extends AudioInstrumentType> = Extract<Active, {type: O; filter: object}>['filter']['type'];
type AnyFilterParameters = { [T in AudioInstrumentType]: FilterParameters<T> }[AudioInstrumentType];
const filterInstances = new WeakSet<object>();
/** Owned editable filter settings with schema-backed limits.
 * @category Instruments
 * @remarks Setters validate before changing state. Clones own independent values.
 */
export class FilterParameters<O extends AudioInstrumentType = AudioInstrumentType> extends DomainObject {
  /** Resolve a filter type using explicit instrument context, without constructing an object.
   * @param input - Integer byte (0–255), canonical ID or exact M8 label.
   * @param instrumentType - Audio instrument type selecting the applicable filter catalog.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid context, numbers, unknown names or ambiguous labels.
   */
  static resolveType<T extends AudioInstrumentType>(input: number | string, instrumentType: T): FilterChoice<T> {
    if (!['sampler','wavsynth','macrosynth','fm_synth','hypersynth','external'].includes(instrumentType))
      throw validationError(validationAt('FilterParameters.resolveType', 'instrumentType'), 'an instrument type with a filter');
    const catalog = instrumentType === 'wavsynth' ? catalogs.parameters_6_0_1_filter_type
      : Object.fromEntries(Object.entries(catalogs.parameters_6_0_1_filter_type).filter(([code]) => Number(code) <= 7));
    return resolveEnum(catalog, input, validationAt('FilterParameters.resolveType')) as FilterChoice<T>;
  }
  /** Resolve a filter type using this object's fixed instrument context; does not edit type.
   * @param input - Integer byte (0–255), canonical ID or exact M8 label.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  resolveType(input: number | string): FilterChoice<O> {
    return FilterParameters.resolveType(input, this.#instrumentType);
  }
  #values: Required<FilterParametersOptions>;
  #instrumentType: O;
  /** Copy complete numeric settings into an independent object.
   * @param values - All numeric fields, validated against the schema; enum controls must use known catalog codes.
   * @param instrumentType - Owning type, used to select filter labels; cannot change afterward.
   * @throws {@link M8ValidationError} for invalid settings.
   * @remarks Independently copy existing settings, preserving unknown codes only in the same context.
   */
  constructor(values: FilterParametersOptions | undefined, instrumentType: O);
  /** Independently copy existing settings, preserving unknown codes only in the same context. */
  constructor(values: FilterParameters<O>, instrumentType: O);
  constructor(values: FilterParametersOptions | FilterParameters<O> = {}, instrumentType: O) {
    assertDomainInput(values, 'FilterParameters');
    super();
    if (!['sampler','wavsynth','macrosynth','fm_synth','hypersynth','external'].includes(instrumentType))
      throw validationError('FilterParameters.instrumentType', 'an instrument type with a filter');
    this.#instrumentType = instrumentType;
    const input = values instanceof FilterParameters ? {...values.#values}
      : authoringOptions(values, 'FilterParameters', ['type', 'cutoff', 'resonance']);
    this.#values = validated('FilterParameters', values instanceof FilterParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<FilterParametersOptions>>('instrument/6.0.1/sam',['filter']))) as unknown as Required<FilterParametersOptions>;
    if (!(values instanceof FilterParameters && values.#instrumentType === instrumentType) && !preservesEnums(values))
      requireKnownEnum(atValidationPath('FilterParameters.type', () => this.resolveType(this.#values.type)), 'FilterParameters.type');
    filterInstances.add(this);
    exposeAccessors(this, ['type', 'cutoff', 'resonance']);
    Object.freeze(this);
    registerDomainInstance(this, FilterParameters.prototype);
  }
  #set(key: keyof FilterParametersOptions, value: number): void {
    if(value===undefined) throw validationError(`FilterParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('FilterParameters', next);
    this.#values = next;
  }
  /** Immutable named value derived from the stored code. Assign a known catalog code to edit.
   * @remarks Unknown file codes survive reading and copying without a label; setters reject them.
   */
  get type(): FilterChoice<O> { return (this.#instrumentType !== 'wavsynth' && this.#values.type > 7 ? unknownEnum(this.#values.type) : enumValue(catalogs.parameters_6_0_1_filter_type, this.#values.type)) as FilterChoice<O>; }
  set type(value: number) { requireKnownEnum(atValidationPath('FilterParameters.type', () => this.resolveType(value)), 'FilterParameters.type'); this.#set('type', value); }
  /** Stored cutoff byte; invalid assignments leave state unchanged. */
  get cutoff(): number { return this.#values.cutoff; }
  set cutoff(value: number) { this.#set('cutoff', value); }
  /** Stored resonance byte; invalid assignments leave state unchanged. */
  get resonance(): number { return this.#values.resonance; }
  set resonance(value: number) { this.#set('resonance', value); }
  /** Return an independent copy with the same settings and instrument context.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): FilterParameters<O> { requireDomainInstance(this, FilterParameters.prototype, validationAt('FilterParameters.clone')); return new FilterParameters(this, this.#instrumentType); }
  /** @internal */
  [cloneDomain](): FilterParameters<O> { return this.clone(); }
}
const amplifierInstances=new WeakSet<object>();
/** Owned editable amplifier settings with schema-backed limits.
 * @category Instruments
 * @remarks Setters validate before changing state. Clones own independent values.
 */
export class AmplifierParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveLimit(input: number | string): EnumValue<typeof catalogs.parameters_6_0_1_limit_type> {
    return resolveEnum(catalogs.parameters_6_0_1_limit_type, input, validationAt('AmplifierParameters.resolveLimit'));
  }
  #values: Required<AmplifierParametersOptions>;
  /** Copy complete numeric settings into an independent object.
   * @param values - All numeric fields, validated against the schema; enum controls must use known catalog codes.
   * @throws {@link M8ValidationError} for invalid settings.
   * @remarks Independently copy existing settings, preserving unknown stored limiter codes.
   */
  constructor(values?: AmplifierParametersOptions);
  /** Independently copy existing settings, preserving unknown stored limiter codes. */
  constructor(values: AmplifierParameters);
  constructor(values: AmplifierParametersOptions | AmplifierParameters = {}) {
    assertDomainInput(values, 'AmplifierParameters');
    super();
    const input = values instanceof AmplifierParameters ? {...values.#values}
      : authoringOptions(values, 'AmplifierParameters', ['amount', 'limit', 'pan']);
    this.#values = validated('AmplifierParameters', values instanceof AmplifierParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<AmplifierParametersOptions>>('instrument/6.0.1/sam',['amplifier']))) as unknown as Required<AmplifierParametersOptions>;
    if (!(values instanceof AmplifierParameters) && !preservesEnums(values))
      requireKnownEnum(atValidationPath('AmplifierParameters.limit', () => AmplifierParameters.resolveLimit(this.#values.limit)), 'AmplifierParameters.limit');
    amplifierInstances.add(this);
    exposeAccessors(this, ['amount', 'limit', 'pan']);
    Object.freeze(this);
    registerDomainInstance(this, AmplifierParameters.prototype);
  }
  #set(key: keyof AmplifierParametersOptions, value: number): void {
    if(value===undefined) throw validationError(`AmplifierParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('AmplifierParameters', next);
    this.#values = next;
  }
  /** Stored amount byte; invalid assignments leave state unchanged. */
  get amount(): number { return this.#values.amount; }
  set amount(value: number) { this.#set('amount', value); }
  /** Immutable named value derived from the stored code. Assign a known catalog code to edit.
   * @remarks Unknown file codes survive reading and copying without a label; setters reject them.
   */
  get limit(): EnumValue<typeof catalogs.parameters_6_0_1_limit_type> { return enumValue(catalogs.parameters_6_0_1_limit_type, this.#values.limit); }
  set limit(value: number) { requireKnownEnum(atValidationPath('AmplifierParameters.limit', () => AmplifierParameters.resolveLimit(value)), 'AmplifierParameters.limit'); this.#set('limit', value); }
  /** Stored pan byte; invalid assignments leave state unchanged. */
  get pan(): number { return this.#values.pan; }
  set pan(value: number) { this.#set('pan', value); }
  /** Return an independent copy with the same settings.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): AmplifierParameters { requireDomainInstance(this, AmplifierParameters.prototype, validationAt('AmplifierParameters.clone')); return new AmplifierParameters(this); }
  /** @internal */
  [cloneDomain](): AmplifierParameters { return this.clone(); }
}
const instrumentMixerInstances = new WeakSet<object>();
/** Owned editable mixer settings with schema-backed limits.
 * @category Instruments
 * @remarks Setters validate before changing state. Clones own independent values.
 */
export class MixerParameters extends DomainObject {
  #values: Required<MixerParametersOptions>;
  /** Copy complete numeric settings into an independent object.
   * @param values - All numeric fields, validated against the schema; enum controls must use known catalog codes.
   * @throws {@link M8ValidationError} for invalid settings.
   */
  constructor(values: MixerParametersOptions = {}) {
    assertDomainInput(values, 'MixerParameters');
    super();
    this.#values = validated('MixerParameters', completeDefaults(authoringOptions(values, 'MixerParameters', ['dry', 'modFx', 'delay', 'reverb']),canonicalDefaults<Required<MixerParametersOptions>>('instrument/6.0.1/sam',['mixer']))) as unknown as Required<MixerParametersOptions>;
    instrumentMixerInstances.add(this);
    exposeAccessors(this, ['dry', 'modFx', 'delay', 'reverb']);
    Object.freeze(this);
    registerDomainInstance(this, MixerParameters.prototype);
  }
  #set(key: keyof MixerParametersOptions, value: number): void {
    if(value===undefined) throw validationError(`MixerParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('MixerParameters', next);
    this.#values = next;
  }
  /** Stored dry byte; invalid assignments leave state unchanged. */
  get dry(): number { return this.#values.dry; }
  set dry(value: number) { this.#set('dry', value); }
  /** Stored modFx byte; invalid assignments leave state unchanged. */
  get modFx(): number { return this.#values.modFx; }
  set modFx(value: number) { this.#set('modFx', value); }
  /** Stored delay byte; invalid assignments leave state unchanged. */
  get delay(): number { return this.#values.delay; }
  set delay(value: number) { this.#set('delay', value); }
  /** Stored reverb byte; invalid assignments leave state unchanged. */
  get reverb(): number { return this.#values.reverb; }
  set reverb(value: number) { this.#set('reverb', value); }
  /** Return an independent copy with the same settings.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MixerParameters { requireDomainInstance(this, MixerParameters.prototype, validationAt('MixerParameters.clone')); return new MixerParameters(this.#values); }
  /** @internal */
  [cloneDomain](): MixerParameters { return this.clone(); }
}
/** Shared editable scalar properties on active instruments. @category Instruments */
interface InstrumentCommonProperties {
  /** ASCII instrument name; null on read means an uninterpreted original name. Assign text to edit. */
  get name(): string | null;
  set name(value: string);
  /** Follow transpose. Unknown stored codes survive reading and cloning; assignments require a boolean. */
  get transpose(): Active['transpose'];
  set transpose(value: boolean);
  /** Stored table tick byte. */
  tableTick: number;
  /** Song instrument-EQ bank reference, or null for unset. A standalone Instrument cannot resolve the EQ. */
  get eqIndex(): number | null;
  set eqIndex(value: number | null);
}
/** Base class for concrete instrument variants. Type and original-file metadata are immutable.
 * @category Instruments
 */
export abstract class Instrument extends DomainObject {
  /** Immutable Instrument schema context, retained by copies and clones. */
  get schema(): SchemaContext { return schemaOf(this); }
  /** Get an installed modulator (index 0–3). Narrow by instanceof or type before accessing variant parameters.
   * @throws {@link M8ValidationError} for an invalid index or a NONE instrument.
   */
  getModulator(index: number): AnyModulator { return checkedSlots(this, index, 'Instrument.getModulator')[index]!; }
  /** Replace a slot atomically, copying parameters into a new owner-bound modulator.
   * @param index - Slot index, 0–3.
   * @param destination - Stored destination nibble, interpreted by this instrument.
   * @param amount - Stored amount byte, 0–255.
   * @param parameters - Concrete parameter instance determines the returned modulator class.
   * @returns Newly installed modulator; supplied parameters are never shared.
   * @throws {@link M8ValidationError} for invalid controls, index or parameter class.
   */
  setModulator(index: number, destination: number, amount: number, parameters: AHDEnvelopeParameters): AHDEnvelope;
  setModulator(index: number, destination: number, amount: number, parameters: ADSREnvelopeParameters): ADSREnvelope;
  setModulator(index: number, destination: number, amount: number, parameters: DrumEnvelopeParameters): DrumEnvelope;
  setModulator(index: number, destination: number, amount: number, parameters: LFOParameters): LFO;
  setModulator(index: number, destination: number, amount: number, parameters: TriggerEnvelopeParameters): TriggerEnvelope;
  setModulator(index: number, destination: number, amount: number, parameters: TrackingParameters): Tracking;
  setModulator(index: number, destination: number, amount: number, parameters: AHDEnvelopeParameters | ADSREnvelopeParameters | DrumEnvelopeParameters | LFOParameters | TriggerEnvelopeParameters | TrackingParameters): AnyModulator;
  setModulator(index: number, destination: number, amount: number, parameters: AHDEnvelopeParameters | ADSREnvelopeParameters | DrumEnvelopeParameters | LFOParameters | TriggerEnvelopeParameters | TrackingParameters): AnyModulator {
    const slots = checkedSlots(this, index, 'Instrument.setModulator');
    let replacement: AnyModulator;
    if (parameters instanceof AHDEnvelopeParameters) replacement = new AHDEnvelope({destination, amount, parameters: numericParameters(parameters) as AHDEnvelopeParametersOptions}, this);
    else if (parameters instanceof ADSREnvelopeParameters) replacement = new ADSREnvelope({destination, amount, parameters: numericParameters(parameters) as ADSREnvelopeParametersOptions}, this);
    else if (parameters instanceof DrumEnvelopeParameters) replacement = new DrumEnvelope({destination, amount, parameters: numericParameters(parameters) as DrumEnvelopeParametersOptions}, this);
    else if (parameters instanceof LFOParameters) replacement = new LFO({destination, amount, parameters: numericParameters(parameters) as LFOParametersOptions}, this);
    else if (parameters instanceof TriggerEnvelopeParameters) replacement = new TriggerEnvelope({destination, amount, parameters: numericParameters(parameters) as TriggerEnvelopeParametersOptions}, this);
    else if (parameters instanceof TrackingParameters) replacement = new Tracking({destination, amount, parameters: numericParameters(parameters) as TrackingParametersOptions}, this);
    else throw validationError(validationAt('Instrument.setModulator', 'parameters'), 'a concrete modulator Parameters instance');
    const next = [...slots]; next[index] = replacement;
    instrumentSlots.set(this, updateCollection(instrumentSlots.get(this)!, next));
    return replacement;
  }

  /** Original instrument record provenance; empty for newly constructed instruments. */
  get metadata(): InstrumentMetadata { return instrumentMetadata.get(this) ?? emptyInstrumentMetadata; }
  declare readonly type: I['type'];
  /** Instrument name; active variants provide validated text editing. NONE remains read-only. */
  get name(): string | null { return instrumentState(this).name; }
  set name(value: string) { setInstrumentCommon(this, 'name', value); }
  /** Follow transpose, or null when unsupported. Assignments on NONE are rejected. */
  get transpose(): Active['transpose'] | null { return this.type === 'none' ? null : activeInstrumentState(this).transpose; }
  set transpose(value: boolean) { setInstrumentCommon(this, 'transpose', value); }
  /** Enable following transpose without changing other instrument settings.
   * @throws {@link M8ValidationError} when called on NONE from JavaScript.
   */
  enableTranspose(this: Instrument & {readonly type: Active['type']}): void { setInstrumentCommon(this, 'transpose', true); }
  /** Disable following transpose without changing other instrument settings.
   * @throws {@link M8ValidationError} when called on NONE from JavaScript.
   */
  disableTranspose(this: Instrument & {readonly type: Active['type']}): void { setInstrumentCommon(this, 'transpose', false); }
  /** Stored table tick byte, or null when unsupported. */
  get tableTick(): number | null { return this.type === 'none' ? null : activeInstrumentState(this).tableTick; }
  set tableTick(value: number) { setInstrumentCommon(this, 'tableTick', value); }
  /** Song EQ reference: assign 0–127 or null for unset. Reads and clones preserve unknown stored codes numerically. NONE returns null and rejects editing. */
  get eqIndex(): number | null { return this.type === 'none' ? null : activeInstrumentState(this).eqIndex; }
  set eqIndex(value: number | null) { setInstrumentCommon(this, 'eqIndex', value); }
  /** Owned table, or null for NONE. Assignment copies every row and FX losslessly
   * and binds the default FX context to this instrument. Old tables stay detached.
   * For a Song-owned instrument, the corresponding Song Table slot is replaced too. Other controls are unchanged.
   * @throws {@link M8ValidationError} for unsupported or invalid assignments.
   */
  get table(): Table | null { return instrumentTables.get(this) ?? null; }
  set table(value: Table) {
    if(this.type==='none') throw validationError('None.table','an active instrument supporting a table');
    if(!tableInstances.has(value)) throw validationError(`${this.constructor.name}.table`,'a Table instance');
    const next=new Table(value,this);
    instrumentTables.set(this,next);
    const owner=instrumentTableSongs.get(this);
    if(owner) {
      const slots=[...owner.song.tables];slots[owner.index]=next;
      songTableSlots.set(owner.song,updateCollection(owner.song.tables,slots) as typeof owner.song.tables);
    }
  }
  /** Four fixed slots, or null when unsupported. Use setModulator for replacement. */
  get modulators(): ModulatorSlots | null {
    return (instrumentSlots.get(this) ?? null) as ModulatorSlots | null;
  }
  /** Owned filter, or null for NONE and MIDI Out. Assignment copies independently
   * using this instrument's catalog. Unknown codes survive only in the same context.
   * Invalid or incompatible assignments leave the installed filter unchanged.
   * @throws {@link M8ValidationError} for invalid or incompatible assignments.
   */
  get filter(): FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'> | null { return instrumentFilters.get(this) ?? null; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) {
    if(this.type==='none'||this.type==='midi_out') throw validationError(`${this.constructor.name}.filter`, 'an audio instrument supporting a filter');
    if(!filterInstances.has(value)) throw validationError(`${this.constructor.name}.filter`, 'a FilterParameters instance');
    const next = new FilterParameters(value as FilterParameters<AudioInstrumentType>, this.type) as AnyFilterParameters;
    instrumentFilters.set(this, next);
  }
  /** Owned amplifier, or null for NONE and MIDI Out. Assignment independently
   * copies an AmplifierParameters instance, preserving unknown limiter codes.
   * Old references remain detached; other controls and provenance stay unchanged.
   * @throws {@link M8ValidationError} for unsupported or invalid assignments.
   */
  get amplifier(): AmplifierParameters | null { return instrumentAmplifiers.get(this) ?? null; }
  set amplifier(value: AmplifierParameters) {
    if(this.type==='none'||this.type==='midi_out') throw validationError(`${this.constructor.name}.amplifier`,'an audio instrument supporting an amplifier');
    if(!amplifierInstances.has(value)) throw validationError(`${this.constructor.name}.amplifier`,'an AmplifierParameters instance');
    instrumentAmplifiers.set(this,new AmplifierParameters(value));
  }
  /** Owned audio mixer, or null for NONE and MIDI Out. Assignment independently
   * copies all four levels. Old references remain detached; other controls and
   * source provenance are unchanged. Invalid assignments leave state unchanged.
   * @throws {@link M8ValidationError} for unsupported or invalid assignments.
   */
  get mixer(): MixerParameters | null { return instrumentMixers.get(this) ?? null; }
  set mixer(value: MixerParameters) {
    if(this.type==='none'||this.type==='midi_out') throw validationError(`${this.constructor.name}.mixer`, 'an audio instrument supporting a mixer');
    if(!instrumentMixerInstances.has(value)) throw validationError(`${this.constructor.name}.mixer`, 'a MixerParameters instance');
    const next = new MixerParameters(value);
    instrumentMixers.set(this, next);
  }
  /** Independently copy all owned content and retain original-file provenance.
   * @remarks Source bytes remain original input, not serialized edits. Instrument type is preserved.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): this { requireDomainInstance(this, Instrument.prototype, validationAt('Instrument.clone')); return instrumentFromValues(this as unknown as I, this.metadata) as unknown as this; }
  /** @internal */
  [cloneDomain](): this { return this.clone(); }
}
// Shared storage and hydration are implementation details, not public base types.
const externalParameterOwners = new WeakMap<External, ExternalParameters>();
const midioutParameterOwners = new WeakMap<MIDIOut, MIDIOutParameters>();
const hypersynthParameterOwners = new WeakMap<Hypersynth, HypersynthParameters>();
const fmSynthParameterOwners = new WeakMap<FMSynth, FMSynthParameters>();
const macrosynthParameterOwners = new WeakMap<Macrosynth, MacrosynthParameters>();
const wavsynthParameterOwners = new WeakMap<Wavsynth, WavsynthParameters>();
const samplerParameterOwners = new WeakMap<Sampler, SamplerParameters>();
const instrumentMixers = new WeakMap<Instrument, MixerParameters>();
const instrumentFilters = new WeakMap<Instrument, AnyFilterParameters>();
const instrumentAmplifiers = new WeakMap<Instrument, AmplifierParameters>();
const instrumentTables = new WeakMap<Instrument, Table>();
// Only installed instruments are bound. Copies and replaced instruments own
// detached tables and cannot mutate a former Song through replacement.
const instrumentTableSongs = new WeakMap<Instrument, {song:Song;index:number}>();
const instrumentSlots = new WeakMap<Instrument, readonly AnyModulator[]>();
const instrumentStates = new WeakMap<Instrument, I>();
function instrumentState(target: Instrument): I { return instrumentStates.get(target)!; }
function activeInstrumentState(target: Instrument): Active { return instrumentState(target) as Active; }
function setInstrumentCommon(target: Instrument, key: keyof InstrumentCommonProperties, value: unknown): void {
  if (target.type === 'none') throw validationError(`None.${key}`, 'a supported editable property on an active instrument');
  if (key === 'name' && typeof value !== 'string') throw validationError(`${target.constructor.name}.name`, 'an ASCII name string');
  if (key === 'transpose' && typeof value !== 'boolean') throw validationError(`${target.constructor.name}.transpose`, 'a boolean');
  if (key === 'eqIndex') validateEQIndex(value, target.constructor.name);
  const next = {...target, [key]: value};
  validateConstructor(target.constructor.name, next);
  instrumentStates.set(target, {...instrumentState(target), [key]: value} as I);
}
function validateEQIndex(value: unknown, name: string): void {
  const count = collectionSizes.Song.eqs;
  if (value !== null && (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= count))
    throw validationError(`${name}.eqIndex`, `an instrument EQ index 0..${count - 1} or null`);
}
function initializeInstrument(target: Instrument, type: I['type'], values: unknown): void {
  transferInstrumentEncoding(values as object,target);
  const preserve = preservesEnums(values) || (values instanceof Instrument && instrumentStates.has(values));
  const input = <T extends object>(record: T): T => preserve ? preserveEnums(record) : record;
  if(type==='hypersynth' && (values as any).parameters instanceof HypersynthParameters) requireSchema((values as any).parameters,target.schema,'hypersynthParameters',target.constructor.name+'.parameters');
  const v = validated(target.constructor.name, withType(values as I, type));
  if (v.type !== 'none' && !preserve) validateEQIndex(v.eqIndex, target.constructor.name);
  instrumentStates.set(target, {...v});
  if (v.type !== 'none') instrumentSlots.set(target, stableCollection(v.modulators.map(slot => modulator(slot, target, preserve || (slot instanceof Modulator && slot.instrument.type === type)))));
  const fields = {table: null, filter: null, amplifier: null, mixer: null, ...v, type,
    ...(v.type === 'sampler' ? {parameters: new SamplerParameters(input({
      modeAmount: v.parameters.modeAmount, playMode: v.parameters.playMode.value,
      slice: v.parameters.slice, start: v.parameters.start, loopStart: v.parameters.loopStart,
      length: v.parameters.length, degrade: v.parameters.degrade, samplePath: v.parameters.samplePath,
    }))} : {}),
    ...(v.type === 'wavsynth' ? {parameters: new WavsynthParameters(input({
      shape: v.parameters.shape.value, size: v.parameters.size, mult: v.parameters.mult,
      warp: v.parameters.warp, scan: v.parameters.scan,
    }))} : {}),
    ...(v.type === 'macrosynth' ? {parameters: new MacrosynthParameters(input({
      shape: v.parameters.shape.value, timbre: v.parameters.timbre, color: v.parameters.color,
      degrade: v.parameters.degrade, redux: v.parameters.redux,
    }))} : {}),
    ...(v.type === 'fm_synth' ? {parameters: new FMSynthParameters(input({
      algorithm: v.parameters.algorithm.value,
      operators: v.parameters.operators.map(operator => ({shape: operator.shape.value,
        ratio: operator.ratio, ratioFine: operator.ratioFine, level: operator.level,
        feedback: operator.feedback, modA: operator.modA?.value ?? null, modB: operator.modB?.value ?? null})) as unknown as Required<FMSynthParametersOptions>['operators'],
      modValues: v.parameters.modValues as Required<FMSynthParametersOptions>['modValues'],
    }))} : {}),
    ...(v.type === 'hypersynth' ? {parameters: hypersynthParametersFromValues({
      shape: v.parameters.shape?.value, shift: v.parameters.shift, swarm: v.parameters.swarm,
      width: v.parameters.width, subosc: v.parameters.subosc, scaleIndex: v.parameters.scaleIndex,
      currentChord: v.parameters.currentChord as HypersynthCurrentChord,
      chords: v.parameters.chords as HypersynthParametersState['chords'],
    }, target.schema.version as HypersynthSchemaVersion)} : {}),
    ...(v.type === 'external' ? {parameters: new ExternalParameters(input({
      input: v.parameters.input.value, port: v.parameters.port.value, channel: v.parameters.channel,
      bank: v.parameters.bank, programChange: v.parameters.programChange,
      cca: v.parameters.customCcs[0]!, ccb: v.parameters.customCcs[1]!,
      ccc: v.parameters.customCcs[2]!, ccd: v.parameters.customCcs[3]!,
    }))} : {}),
    ...(v.type === 'midi_out' ? {parameters: new MIDIOutParameters(input({
      port: v.parameters.port.value, channel: v.parameters.channel, bank: v.parameters.bank,
      programChange: v.parameters.programChange,
      cca: v.parameters.customCcs[0]!, ccb: v.parameters.customCcs[1]!, ccc: v.parameters.customCcs[2]!, ccd: v.parameters.customCcs[3]!, cce: v.parameters.customCcs[4]!, ccf: v.parameters.customCcs[5]!, ccg: v.parameters.customCcs[6]!, cch: v.parameters.customCcs[7]!, cci: v.parameters.customCcs[8]!, ccj: v.parameters.customCcs[9]!
    }))} : {}),
    ...(v.type !== 'none' ? {table: new Table(input(v.table) as unknown as TableOptions, target)} : {}),
    ...(v.type !== 'none' && v.type !== 'midi_out' ? {
      filter: new FilterParameters(input({...v.filter, type: v.filter.type.value}), type as AudioInstrumentType),
      amplifier: new AmplifierParameters(input({...v.amplifier, limit: v.amplifier.limit.value})),
      mixer: new MixerParameters(v.mixer),
    } : {}),
    metadata: undefined};
  if(v.type==='sampler'||v.type==='midi_out') transferParameterEncoding(v.parameters,fields.parameters as object);
  const {table: ownedTable,amplifier: ownedAmplifier,filter: ownedFilter,mixer: ownedMixer,...snapshotFields}=fields;
  if(ownedMixer instanceof MixerParameters) instrumentMixers.set(target,ownedMixer);
  if(ownedTable instanceof Table) instrumentTables.set(target,ownedTable);
  if(ownedFilter instanceof FilterParameters) instrumentFilters.set(target,ownedFilter as AnyFilterParameters);
  if(ownedAmplifier instanceof AmplifierParameters) instrumentAmplifiers.set(target,ownedAmplifier);
  const descriptors = Object.getOwnPropertyDescriptors(immutableSnapshot(snapshotFields));
  if(type==='sampler') {
    samplerParameterOwners.set(target as Sampler, fields.parameters as SamplerParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='wavsynth') {
    wavsynthParameterOwners.set(target as Wavsynth, fields.parameters as WavsynthParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='macrosynth') {
    macrosynthParameterOwners.set(target as Macrosynth, fields.parameters as MacrosynthParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='fm_synth') {
    fmSynthParameterOwners.set(target as FMSynth, fields.parameters as FMSynthParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='hypersynth') {
    hypersynthParameterOwners.set(target as Hypersynth, fields.parameters as HypersynthParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='external') {
    externalParameterOwners.set(target as External, fields.parameters as ExternalParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  if(type==='midi_out') {
    midioutParameterOwners.set(target as MIDIOut, fields.parameters as MIDIOutParameters);
    delete (descriptors as Record<string, PropertyDescriptor>).parameters;
    exposeAccessors(target, ['parameters']);
  }
  const keys = ['name', 'transpose', 'tableTick', 'eqIndex'];
  delete (descriptors as Record<string, PropertyDescriptor>).metadata;
  delete (descriptors as Record<string, PropertyDescriptor>).modulators;
  delete (descriptors as Record<string, PropertyDescriptor>).table;
  exposeAccessors(target, ['modulators','table','amplifier','filter','mixer']);
  for (const key of keys) delete descriptors[key];
  exposeAccessors(target, [...keys, 'metadata']);
  Object.defineProperties(target, descriptors);
  Object.freeze(target);
}
/** Constructor overrides for {@link None}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface NoneOptions {
  /** Stored ASCII name, default empty; read-only afterward. */
  readonly name?: string;
}
/** @internal Stored None name; null retains an uninterpreted original name. */
export type NoneState = Extract<I,{type:'none'}>;
function noneAuthoringValues(values: NoneOptions): NoneState {
  const v=completeDefaults(authoringOptions(values,'None',['name']),{name:''});
  if(typeof v.name!=='string')throw validationError('None.name','an ASCII name string');
  return validated('None',{type:'none',name:v.name}) as unknown as NoneState;
}
/** None instrument with read-only empty-instrument state.
 * @category Instruments
 */
export class None extends Instrument {
  /** Fixed instrument discriminator. */
  declare readonly type: 'none';
  /** Unsupported on NONE; read-only. */
  get transpose(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get tableTick(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get eqIndex(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get modulators(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get table(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get filter(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get amplifier(): null { return null; }
  /** Unsupported on NONE; read-only. */
  get mixer(): null { return null; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Optional name (default empty), or an existing None to copy losslessly. No editable instrument settings are implied. Writing uses the reviewed schema-specific None default for bytes without a preserved source.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: NoneOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: None, schema?: SchemaOptions);
  constructor(values: NoneOptions | None = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'None');
    super(); bindSchema(this,'instrument',schema,'None',values instanceof None?values:undefined); initializeInstrument(this, 'none', values instanceof Instrument || preservesEnums(values) ? values : noneAuthoringValues(values));
    registerDomainInstance(this, None.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. */
  get name(): string | null { return super.name; }
}
/** Constructor overrides for {@link Sampler}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface SamplerOptions extends AudioInstrumentOptions {
  /** Numeric options or an existing parameter object copied independently. */
  readonly parameters?: SamplerParametersOptions | SamplerParameters;
}
/** Shared overrides for active instruments; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface InstrumentOptions {
  /** ASCII name within the fixed instrument name field. */ readonly name?: string;
  /** Follow Song transpose; author a boolean, not a stored-code wrapper. */ readonly transpose?: boolean;
  /** Table tick byte, 0–255. */ readonly tableTick?: number;
  /** Instrument EQ bank 0–127, or null for unset. */ readonly eqIndex?: number | null;
  /** Omit for the default four slots. A supplied collection must contain exactly four slots; modulators are copied and rebound to the new instrument. */
  readonly modulators?: readonly (InstrumentModulatorOptions | AnyModulator)[];
  /** Sixteen-row table, copied and rebound to the new instrument. */ readonly table?: TableOptions | Table;
}
/** Shared audio-instrument inputs; the enclosing class determines filter context.
 * @category Instruments
 */
export interface AudioInstrumentOptions extends InstrumentOptions {
  /** Numeric options or existing filter settings; foreign context is revalidated. */ readonly filter?: FilterParametersOptions | { [T in AudioInstrumentType]: FilterParameters<T> }[AudioInstrumentType];
  /** Numeric options or an independently copied amplifier. */ readonly amplifier?: AmplifierParametersOptions | AmplifierParameters;
  /** Numeric options or independently copied levels and sends. */ readonly mixer?: MixerParametersOptions | MixerParameters;
}
/** New modulator slot inputs. Parameter class determines its type, matching setModulator.
 * @category Modulators
 */
export interface InstrumentModulatorOptions {
  /** Known destination code in the receiving instrument's catalog; omission uses the slot default. */ readonly destination?: number;
  /** Modulation amount byte, 0–255. */ readonly amount?: number;
  /** Concrete parameter object, copied independently; omission retains this slot's default type. No type discriminator or display fields. */
  readonly parameters?: AHDEnvelopeParameters | ADSREnvelopeParameters | DrumEnvelopeParameters | LFOParameters | TriggerEnvelopeParameters | TrackingParameters;
}
/** @internal Parsed Sampler values, separate from public numeric authoring inputs. */
export type SamplerState = Extract<I,{type:'sampler'}>;
function instrumentModulatorInput(value: unknown,index: number,instrumentType: 'sampler'|'wavsynth'|'macrosynth'|'fm_synth'|'external'|'midi_out'|'hypersynth',name: string): M {
  const path=`${name}.modulators[${index}]`;
  const resolve=(value:number)=>resolveEnum(modulationDestinations[instrumentType],value,path+'.destination',15);
  if(value instanceof Modulator) {
    if(value.instrument.type!==instrumentType) requireKnownEnum(resolve(value.destination.value),path+'.destination');
    return {type:value.type,destination:enumValue(modulationDestinations[instrumentType],value.destination.value),amount:value.amount,parameters:(value as AnyModulator).parameters.clone()} as unknown as M;
  }
  const v=authoringOptions(value,path,['destination','amount','parameters']);
  if(typeof v.destination!=='number')throw validationError(path+'.destination','a numeric destination code');
  const destination=resolve(v.destination);requireKnownEnum(destination,path+'.destination');
  const amount=mappingByte(v.amount,path+'.amount');
  const p=v.parameters;
  const type=p instanceof AHDEnvelopeParameters?'ahd_env':p instanceof ADSREnvelopeParameters?'adsr_env':p instanceof DrumEnvelopeParameters?'drum_env':p instanceof LFOParameters?'lfo':p instanceof TriggerEnvelopeParameters?'trig_env':p instanceof TrackingParameters?'tracking':undefined;
  if(!type)throw validationError(path+'.parameters','a concrete modulator Parameters instance');
  return {type,destination,amount,parameters:(p as NonNullable<InstrumentModulatorOptions['parameters']>).clone()} as unknown as M;
}
function defaultModulatorOptions(value: {type:number;destination:number;amount:number;parameters:object}): Required<InstrumentModulatorOptions> {
  const constructors=[AHDEnvelopeParameters,ADSREnvelopeParameters,DrumEnvelopeParameters,LFOParameters,TriggerEnvelopeParameters,TrackingParameters] as const;
  const C=constructors[value.type];
  if(!C)throw new Error('Missing canonical modulator type');
  return {destination:value.destination,amount:value.amount,parameters:new (C as new (input:object)=>NonNullable<InstrumentModulatorOptions['parameters']>)(value.parameters)};
}
function instrumentAuthoringValues(instrumentType: 'sampler'|'wavsynth'|'macrosynth'|'fm_synth'|'external'|'midi_out'|'hypersynth',options: SamplerOptions | WavsynthOptions | MacrosynthOptions | FMSynthOptions | ExternalOptions | MIDIOutOptions | HypersynthOptions, schema: SchemaContext): SamplerState | WavsynthState | MacrosynthState | FMSynthState | ExternalState | MIDIOutState | HypersynthState {
  const name=instrumentType==='sampler'?'Sampler':instrumentType==='wavsynth'?'Wavsynth':instrumentType==='macrosynth'?'Macrosynth':instrumentType==='fm_synth'?'FMSynth':instrumentType==='external'?'External':instrumentType==='midi_out'?'MIDIOut':'Hypersynth';
  const supplied=authoringOptions(options,name,['name','transpose','tableTick','eqIndex','modulators','table','parameters',...(instrumentType==='midi_out'?[]:['filter','amplifier','mixer'])]);
  const role={sampler:'sam',wavsynth:'wav',macrosynth:'mac',fm_synth:'fm',external:'ext',midi_out:'mid',hypersynth:'hyp'}[instrumentType];
  const {type:ignoredType,...defaults}=canonicalDefaults<any>(`instrument/${schema.version}/${role}`);
  defaults.modulators=defaults.modulators.map(defaultModulatorOptions);
  const v=completeDefaults(supplied,defaults);

  if(typeof v.name!=='string')throw validationError(name+'.name','an ASCII name string');
  if(typeof v.transpose!=='boolean')throw validationError(name+'.transpose','a boolean');
  validateEQIndex(v.eqIndex,name);
  if(!Array.isArray(v.modulators)||v.modulators.length!==collectionSizes[name].modulators)throw validationError(name+'.modulators','exactly four modulator slots');
  const modulators=Array.from(v.modulators,(value,index)=>{
    if(value===undefined)throw validationError(`${name}.modulators[${index}]`,'a present modulator slot');
    return instrumentModulatorInput(value instanceof Modulator?value:completeDefaults(authoringOptions(value,`${name}.modulators[${index}]`,['destination','amount','parameters']),defaults.modulators[index]),index,instrumentType,name);
  });
  function component<T>(field:string,create:()=>T):T {
    try{return create();}catch(e){if(e instanceof M8ValidationError){throw rebaseValidationError(e, `${name}.${field}`);}throw e;}
  }
  if(instrumentType==='hypersynth' && v.parameters instanceof HypersynthParameters) {
    requireDomainInstance(v.parameters,HypersynthParameters.prototype,validationAt('Hypersynth','parameters'));
    requireSchema(v.parameters,schema,'hypersynthParameters',name+'.parameters');
  }
  const parameters=component('parameters',()=>instrumentType==='sampler'?new SamplerParameters(v.parameters as SamplerParametersOptions):instrumentType==='wavsynth'?new WavsynthParameters(v.parameters as WavsynthParametersOptions):instrumentType==='macrosynth'?new MacrosynthParameters(v.parameters as MacrosynthParametersOptions):instrumentType==='fm_synth'?new FMSynthParameters(v.parameters as FMSynthParametersOptions):instrumentType==='external'?new ExternalParameters(v.parameters as ExternalParametersOptions):instrumentType==='midi_out'?new MIDIOutParameters(v.parameters as MIDIOutParametersOptions):new HypersynthParameters(v.parameters as HypersynthParametersOptions,childSchema(schema,'hypersynthParameters')));
  const filter=instrumentType==='midi_out'?null:component('filter',()=>new FilterParameters(v.filter as FilterParametersOptions,instrumentType));
  const amplifier=instrumentType==='midi_out'?null:component('amplifier',()=>new AmplifierParameters(v.amplifier as AmplifierParametersOptions));
  const mixer=instrumentType==='midi_out'?null:component('mixer',()=>new MixerParameters(v.mixer as MixerParametersOptions));
  const table=component('table',()=>{if(v.table === undefined) throw validationError('Table','a present Table or TableOptions'); return new Table(v.table as TableOptions);});
  // Every fresh input has passed its authoring boundary. Hydrate their detached
  // snapshots so copied component instances retain original unknown values.
  return preserveEnums(validated(name,{type:instrumentType,name:v.name,transpose:v.transpose,tableTick:v.tableTick,eqIndex:v.eqIndex,
    modulators,table,parameters,...(instrumentType==='midi_out'?{}:{filter,amplifier,mixer})}) as unknown as SamplerState | WavsynthState | MacrosynthState | FMSynthState | ExternalState | MIDIOutState | HypersynthState);
}

/** Constructor overrides for {@link SamplerParameters}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface SamplerParametersOptions {
  /** Mode-specific argument byte: DETUNE for playMode 00–08, STEPS for 09–0B, BPM for 0C–0E. Changing playMode preserves this byte. */
  readonly modeAmount?: number;
  /** Stored playback mode code. */
  readonly playMode?: number;
  /** Sample slice count, an integer from 0 through 128 when authored. */
  readonly slice?: number;
  /** Sample start byte. */
  readonly start?: number;
  /** Sample loop start byte. */
  readonly loopStart?: number;
  /** Sample length byte. */
  readonly length?: number;
  /** Sample degradation byte. */
  readonly degrade?: number;
  /** ASCII sample path, at most 127 bytes without NUL. No filesystem access is performed. */
  readonly samplePath?: string;
}
function requireSamplerSlice(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 128)
    throw validationError('SamplerParameters.slice', 'an integer from 0 through 128');
}
const samplerParameterInstances = new WeakSet<object>();
/** Editable Sampler parameters with schema-backed validation and independent ownership.
 * @category Instruments
 * @remarks Changing playMode updates modeAmountLabel without changing modeAmount.
 * Unknown playback codes are preserved without an invented label. Invalid edits are atomic.
 */
export class SamplerParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolvePlayMode(input: number | string): EnumValue<typeof catalogs.sampler_6_0_1_play_mode> {
    return resolveEnum(catalogs.sampler_6_0_1_play_mode, input, validationAt('SamplerParameters.resolvePlayMode'));
  }
  #values: Required<SamplerParametersOptions>;
  /** Copy complete numeric parameters or an existing instance into independent state.
   * @param values - Complete numeric parameters; playMode must be a known catalog code. Copy an existing instance to preserve unknown file codes.
   * @throws {@link M8ValidationError} for invalid types, numeric limits or sample paths.
   */
  constructor(values?: SamplerParametersOptions);
  /** Copy an existing parameter object independently. */
  constructor(values: SamplerParameters);
  constructor(values: SamplerParametersOptions | SamplerParameters = {}) {
    assertDomainInput(values, 'SamplerParameters');
    super();
    const input = values instanceof SamplerParameters ? {...values.#values}
      : authoringOptions(values, 'SamplerParameters', ['modeAmount','playMode','slice','start','loopStart','length','degrade','samplePath']);
    this.#values = validated('SamplerParameters', values instanceof SamplerParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<SamplerParametersOptions>>('instrument/6.0.1/sam',['parameters']))) as unknown as Required<SamplerParametersOptions>;
    if (!(values instanceof SamplerParameters) && !preservesEnums(values)) {
      requireKnownEnum(atValidationPath('SamplerParameters.playMode', () => SamplerParameters.resolvePlayMode(this.#values.playMode)), 'SamplerParameters.playMode');
      requireSamplerSlice(this.#values.slice);
    }
    samplerParameterInstances.add(this);
    exposeAccessors(this, ['modeAmount','playMode','slice','start','loopStart','length','degrade','samplePath','modeAmountLabel','sliceLabel']);
    Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, SamplerParameters.prototype);
  }
  #set(key: keyof SamplerParametersOptions, value: number | string): void {
    if(value===undefined) throw validationError(`SamplerParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('SamplerParameters', next);
    this.#values = next;
  }
  /** Immutable named playback mode. Assign a known catalog code; unknown file codes survive reading and copying. */
  get playMode(): EnumValue<typeof catalogs.sampler_6_0_1_play_mode> { return enumValue(catalogs.sampler_6_0_1_play_mode, this.#values.playMode); }
  set playMode(value: number) { requireKnownEnum(atValidationPath('SamplerParameters.playMode', () => SamplerParameters.resolvePlayMode(value)), 'SamplerParameters.playMode'); this.#set('playMode', value); }
  /** M8 field label for modeAmount, derived from playMode: DETUNE, STEPS or BPM; null for an unknown mode. This is not a stored setting. Format modeAmount with display.hex. */
  get modeAmountLabel(): 'DETUNE' | 'STEPS' | 'BPM' | null { return samplerModeAmountLabel(this.#values.playMode); }
  /** Mode-specific argument byte: DETUNE for playMode 00–08, STEPS for 09–0B, BPM for 0C–0E. Changing playMode preserves this byte. */
  get modeAmount(): number { return this.#values.modeAmount; }
  set modeAmount(value: number) { this.#set('modeAmount', value); }
  /** Sample slice count, an integer from 0 through 128 when authored. */
  get slice(): number { return this.#values.slice; }
  set slice(value: number) { requireSamplerSlice(value); this.#set('slice', value); }
  /** Read-only decimal slice-count label, for example (128). Combine with display.hex(slice) for 80 (128). Null for stored values outside the verified 0–128 range. */
  get sliceLabel(): string | null { return this.#values.slice <= 128 ? `(${this.#values.slice})` : null; }
  /** Sample start byte. */
  get start(): number { return this.#values.start; }
  set start(value: number) { this.#set('start', value); }
  /** Sample loop start byte. */
  get loopStart(): number { return this.#values.loopStart; }
  set loopStart(value: number) { this.#set('loopStart', value); }
  /** Sample length byte. */
  get length(): number { return this.#values.length; }
  set length(value: number) { this.#set('length', value); }
  /** Sample degradation byte. */
  get degrade(): number { return this.#values.degrade; }
  set degrade(value: number) { this.#set('degrade', value); }
  /** ASCII sample path, at most 127 bytes without NUL. No filesystem access is performed. */
  get samplePath(): string { return this.#values.samplePath; }
  set samplePath(value: string) { this.#set('samplePath', value); }
  /** Return an independent copy of all stored parameters.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): SamplerParameters { requireDomainInstance(this, SamplerParameters.prototype, validationAt('SamplerParameters.clone')); return new SamplerParameters(this); }
  /** @internal */
  [cloneDomain](): SamplerParameters { return this.clone(); }
}
/** Sampler instrument with editable common properties and owned components.
 * @category Instruments
 */
export class Sampler extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.sampler> {
    return resolveEnum(modulationDestinations.sampler, input, validationAt('Sampler.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'sampler';
  /** Owned Sampler parameters. Assignment independently copies an existing instance,
   * preserving unknown playback codes and stored slice outliers. Prior references
   * remain detached; other controls, MIDI mappings and source provenance are unchanged.
   * @throws {@link M8ValidationError} for invalid assignments, before changing state.
   */
  get parameters(): SamplerParameters { return samplerParameterOwners.get(this)!; }
  set parameters(value: SamplerParameters) {
    if(!samplerParameterInstances.has(value)) throw validationError('Sampler.parameters', 'a SamplerParameters instance');
    const next = new SamplerParameters(value);
    samplerParameterOwners.set(this, next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'sampler'> { return super.filter as FilterParameters<'sampler'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete controls and components, or an existing Sampler to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: SamplerOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: Sampler, schema?: SchemaOptions);
  constructor(values: SamplerOptions | Sampler = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Sampler');
    super(); bindSchema(this,'instrument',schema,'Sampler',values instanceof Sampler?values:undefined); initializeInstrument(this, 'sampler', values instanceof Sampler || preservesEnums(values) ? values : instrumentAuthoringValues('sampler',values,this.schema));
    registerDomainInstance(this, Sampler.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link Wavsynth}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface WavsynthOptions extends AudioInstrumentOptions {
  /** Numeric options or an existing parameter object, copied independently. */
  readonly parameters?: WavsynthParametersOptions | WavsynthParameters;
}
/** @internal Parsed Wavsynth values; public construction uses numeric options. */
export type WavsynthState = Extract<I,{type:'wavsynth'}>;
/** Numeric constructor overrides for {@link WavsynthParameters}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface WavsynthParametersOptions {
  /** Oscillator shape code. */
  readonly shape?: number;
  /** Oscillator size byte. */
  readonly size?: number;
  /** Oscillator multiplier byte. */
  readonly mult?: number;
  /** Waveform warp byte. */
  readonly warp?: number;
  /** Wavetable scan byte. */
  readonly scan?: number;
}
const wavsynthParameterInstances = new WeakSet<object>();
/** Editable Wavsynth parameters with schema-backed validation and independent ownership.
 * @category Instruments
 * @remarks Unknown shape codes retain their original byte without an invented label.
 * Invalid edits leave the object unchanged.
 */
export class WavsynthParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveShape(input: number | string): EnumValue<typeof catalogs.wavsynth_6_0_1_shape> {
    return resolveEnum(catalogs.wavsynth_6_0_1_shape, input, validationAt('WavsynthParameters.resolveShape'));
  }
  #values: Required<WavsynthParametersOptions>;
  /** Copy complete numeric parameters into independent state.
   * @param values - All five stored parameters; shape must be a known catalog code. Copy an existing instance to preserve unknown file codes.
   * @throws {@link M8ValidationError} for invalid types, missing fields or numeric limits.
   */
  constructor(values?: WavsynthParametersOptions);
  /** Copy an existing parameter object independently. */
  constructor(values: WavsynthParameters);
  constructor(values: WavsynthParametersOptions | WavsynthParameters = {}) {
    assertDomainInput(values, 'WavsynthParameters');
    super();
    const input = values instanceof WavsynthParameters ? {...values.#values}
      : authoringOptions(values, 'WavsynthParameters', ['shape','size','mult','warp','scan']);
    this.#values = validated('WavsynthParameters', values instanceof WavsynthParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<WavsynthParametersOptions>>('instrument/6.0.1/wav',['parameters']))) as unknown as Required<WavsynthParametersOptions>;
    if (!(values instanceof WavsynthParameters) && !preservesEnums(values)) {
      requireKnownEnum(atValidationPath('WavsynthParameters.shape', () => WavsynthParameters.resolveShape(this.#values.shape)), 'WavsynthParameters.shape');
    }
    wavsynthParameterInstances.add(this);
    exposeAccessors(this, ['shape','size','mult','warp','scan']);
    Object.freeze(this);
    registerDomainInstance(this, WavsynthParameters.prototype);
  }
  #set(key: keyof WavsynthParametersOptions, value: number): void {
    if(value===undefined) throw validationError(`WavsynthParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('WavsynthParameters', next);
    this.#values = next;
  }
  /** Immutable named shape. Assign a known catalog code; unknown file codes survive reading and copying. */
  get shape(): EnumValue<typeof catalogs.wavsynth_6_0_1_shape> { return enumValue(catalogs.wavsynth_6_0_1_shape, this.#values.shape); }
  set shape(value: number) { requireKnownEnum(atValidationPath('WavsynthParameters.shape', () => WavsynthParameters.resolveShape(value)), 'WavsynthParameters.shape'); this.#set('shape', value); }
  /** Oscillator size byte. */
  get size(): number { return this.#values.size; }
  set size(value: number) { this.#set('size', value); }
  /** Oscillator multiplier byte. */
  get mult(): number { return this.#values.mult; }
  set mult(value: number) { this.#set('mult', value); }
  /** Waveform warp byte. */
  get warp(): number { return this.#values.warp; }
  set warp(value: number) { this.#set('warp', value); }
  /** Wavetable scan byte. */
  get scan(): number { return this.#values.scan; }
  set scan(value: number) { this.#set('scan', value); }
  /** Return an independent copy of all stored parameters.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): WavsynthParameters { requireDomainInstance(this, WavsynthParameters.prototype, validationAt('WavsynthParameters.clone')); return new WavsynthParameters(this); }
  /** @internal */
  [cloneDomain](): WavsynthParameters { return this.clone(); }
}
/** Wavsynth instrument with editable common properties and owned components.
 * @category Instruments
 */
export class Wavsynth extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.wavsynth> {
    return resolveEnum(modulationDestinations.wavsynth, input, validationAt('Wavsynth.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'wavsynth';
  /** Owned Wavsynth parameters. Assignment independently copies an existing instance,
   * preserving unknown stored shape codes. Prior references remain detached;
   * other controls, MIDI mappings and source provenance are unchanged.
   * @throws {@link M8ValidationError} for invalid assignments, before changing state.
   */
  get parameters(): WavsynthParameters { return wavsynthParameterOwners.get(this)!; }
  set parameters(value: WavsynthParameters) {
    if(!wavsynthParameterInstances.has(value)) throw validationError('Wavsynth.parameters', 'a WavsynthParameters instance');
    const next = new WavsynthParameters(value);
    wavsynthParameterOwners.set(this, next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'wavsynth'> { return super.filter as FilterParameters<'wavsynth'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete numeric WavsynthOptions with owned components, or an existing Wavsynth to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: WavsynthOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: Wavsynth, schema?: SchemaOptions);
  constructor(values: WavsynthOptions | Wavsynth = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Wavsynth');
    super(); bindSchema(this,'instrument',schema,'Wavsynth',values instanceof Wavsynth?values:undefined); initializeInstrument(this, 'wavsynth', values instanceof Wavsynth || preservesEnums(values) ? values : instrumentAuthoringValues('wavsynth',values,this.schema));
    registerDomainInstance(this, Wavsynth.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link Macrosynth}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface MacrosynthOptions extends AudioInstrumentOptions {
  /** Numeric options or an existing parameter object, copied independently. */
  readonly parameters?: MacrosynthParametersOptions | MacrosynthParameters;
}
/** @internal Parsed Macrosynth values, separate from public authoring inputs. */
export type MacrosynthState = Extract<I,{type:'macrosynth'}>;
/** Numeric constructor overrides for {@link MacrosynthParameters}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface MacrosynthParametersOptions {
  /** Oscillator shape code. */
  readonly shape?: number;
  /** Timbre byte. */
  readonly timbre?: number;
  /** Color byte. */
  readonly color?: number;
  /** Degradation byte. */
  readonly degrade?: number;
  /** Sample-rate reduction byte. */
  readonly redux?: number;
}
const macrosynthParameterInstances = new WeakSet<object>();
/** Editable Macrosynth parameters with schema-backed validation and independent ownership.
 * @category Instruments
 * @remarks Unknown shape codes retain their original byte without an invented label.
 * Invalid edits leave the object unchanged.
 */
export class MacrosynthParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without constructing or editing an object.
   * @param input - Integer byte (0–255), case-sensitive ID or label; no trimming or aliases.
   * @returns An immutable named value; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveShape(input: number | string): EnumValue<typeof catalogs.macrosynth_6_0_1_shape> {
    return resolveEnum(catalogs.macrosynth_6_0_1_shape, input, validationAt('MacrosynthParameters.resolveShape'));
  }
  #values: Required<MacrosynthParametersOptions>;
  /** Copy complete numeric parameters into independent state.
   * @param values - All five stored parameters; shape must be a known catalog code. Copy an existing instance to preserve unknown file codes.
   * @throws {@link M8ValidationError} for invalid types, missing fields or numeric limits.
   */
  constructor(values?: MacrosynthParametersOptions);
  /** Copy an existing parameter object independently. */
  constructor(values: MacrosynthParameters);
  constructor(values: MacrosynthParametersOptions | MacrosynthParameters = {}) {
    assertDomainInput(values, 'MacrosynthParameters');
    super();
    const input = values instanceof MacrosynthParameters ? {...values.#values}
      : authoringOptions(values, 'MacrosynthParameters', ['shape','timbre','color','degrade','redux']);
    this.#values = validated('MacrosynthParameters', values instanceof MacrosynthParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<MacrosynthParametersOptions>>('instrument/6.0.1/mac',['parameters']))) as unknown as Required<MacrosynthParametersOptions>;
    if (!(values instanceof MacrosynthParameters) && !preservesEnums(values)) {
      requireKnownEnum(atValidationPath('MacrosynthParameters.shape', () => MacrosynthParameters.resolveShape(this.#values.shape)), 'MacrosynthParameters.shape');
    }
    macrosynthParameterInstances.add(this);
    exposeAccessors(this, ['shape','timbre','color','degrade','redux']);
    Object.freeze(this);
    registerDomainInstance(this, MacrosynthParameters.prototype);
  }
  #set(key: keyof MacrosynthParametersOptions, value: number): void {
    if(value===undefined) throw validationError(`MacrosynthParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('MacrosynthParameters', next);
    this.#values = next;
  }
  /** Immutable named shape. Assign a known catalog code; unknown file codes survive reading and copying. */
  get shape(): EnumValue<typeof catalogs.macrosynth_6_0_1_shape> { return enumValue(catalogs.macrosynth_6_0_1_shape, this.#values.shape); }
  set shape(value: number) { requireKnownEnum(atValidationPath('MacrosynthParameters.shape', () => MacrosynthParameters.resolveShape(value)), 'MacrosynthParameters.shape'); this.#set('shape', value); }
  /** Timbre byte. */
  get timbre(): number { return this.#values.timbre; }
  set timbre(value: number) { this.#set('timbre', value); }
  /** Color byte. */
  get color(): number { return this.#values.color; }
  set color(value: number) { this.#set('color', value); }
  /** Degradation byte. */
  get degrade(): number { return this.#values.degrade; }
  set degrade(value: number) { this.#set('degrade', value); }
  /** Sample-rate reduction byte. */
  get redux(): number { return this.#values.redux; }
  set redux(value: number) { this.#set('redux', value); }
  /** Return an independent copy of all stored parameters.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MacrosynthParameters { requireDomainInstance(this, MacrosynthParameters.prototype, validationAt('MacrosynthParameters.clone')); return new MacrosynthParameters(this); }
  /** @internal */
  [cloneDomain](): MacrosynthParameters { return this.clone(); }
}
/** Macrosynth instrument with editable common properties and owned components.
 * @category Instruments
 */
export class Macrosynth extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.macrosynth> {
    return resolveEnum(modulationDestinations.macrosynth, input, validationAt('Macrosynth.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'macrosynth';
  /** Owned Macrosynth parameters. Assignment independently copies an existing instance,
   * preserving unknown stored shape codes. Prior references remain detached;
   * other controls, MIDI mappings and source provenance are unchanged.
   * @throws {@link M8ValidationError} for invalid assignments, before changing state.
   */
  get parameters(): MacrosynthParameters { return macrosynthParameterOwners.get(this)!; }
  set parameters(value: MacrosynthParameters) {
    if(!macrosynthParameterInstances.has(value)) throw validationError('Macrosynth.parameters', 'a MacrosynthParameters instance');
    const next = new MacrosynthParameters(value);
    macrosynthParameterOwners.set(this, next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'macrosynth'> { return super.filter as FilterParameters<'macrosynth'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete numeric MacrosynthOptions with owned components, or an existing Macrosynth to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: MacrosynthOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: Macrosynth, schema?: SchemaOptions);
  constructor(values: MacrosynthOptions | Macrosynth = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Macrosynth');
    super(); bindSchema(this,'instrument',schema,'Macrosynth',values instanceof Macrosynth?values:undefined); initializeInstrument(this, 'macrosynth', values instanceof Macrosynth || preservesEnums(values) ? values : instrumentAuthoringValues('macrosynth',values,this.schema));
    registerDomainInstance(this, Macrosynth.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link FMSynth}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface FMSynthOptions extends AudioInstrumentOptions {
  /** Numeric options or existing FM parameters; operators are independently copied. */
  readonly parameters?: FMSynthParametersOptions | FMSynthParameters;
}
/** @internal Parsed FM values, separate from public authoring inputs. */
export type FMSynthState = Extract<I,{type:'fm_synth'}>;
/** Numeric constructor overrides for {@link FMSynthOperatorParameters}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface FMSynthOperatorParametersOptions {
  /** Operator waveform code. */
  readonly shape?: number;
  /** Coarse RATIO, authored as an integer from 0 through 99 (decimal). */
  readonly ratio?: number;
  /** FINE, authored as an integer from 0 through 99 (decimal). */
  readonly ratioFine?: number;
  /** Operator level byte. */
  readonly level?: number;
  /** Operator feedback byte. */
  readonly feedback?: number;
  /** First FM modulation assignment code or null for unset; numeric 00 normalizes to null. */
  readonly modA?: number | null;
  /** Second FM modulation assignment code or null for unset; numeric 00 normalizes to null. */
  readonly modB?: number | null;
}
function requireFMRatio(value: unknown, field: 'ratio' | 'ratioFine'): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 99)
    throw validationError(`FMSynthOperatorParameters.${field}`, 'an integer from 0 through 99 (decimal)');
}
/** Editable parameters for one FM operator, with independent ownership.
 * @category Instruments
 * @remarks Numeric authoring requires known enum options. Reading and copying
 * preserve unknown file codes. Invalid assignments leave state unchanged.
 */
export class FMSynthOperatorParameters extends DomainObject {
  /** Resolve a numeric code, canonical ID or exact M8 label without editing.
   * @param input - Integer byte, case-sensitive ID or label; no aliases or coercion.
   * @returns An immutable named value; unknown numeric codes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid input or unknown/ambiguous names.
   */
  static resolveShape(input: number | string): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_shape> {
    return resolveEnum(catalogs.fm_synth_6_0_1_operator_shape, input, validationAt('FMSynthOperatorParameters.resolveShape'));
  }
  /** Resolve a numeric code, canonical ID or exact M8 label without editing.
   * @param input - Null, integer byte, case-sensitive ID or label; no aliases or coercion.
   * @returns A named value or null for unset; unknown non-sentinel numeric codes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid input or unknown/ambiguous names.
   */
  static resolveModA(input: number | string | null): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_mod_slot> | null {
    return resolveNullableEnum(catalogs.fm_synth_6_0_1_operator_mod_slot, input, 0, validationAt('FMSynthOperatorParameters.resolveModA'));
  }
  /** Resolve a numeric code, canonical ID or exact M8 label without editing.
   * @param input - Null, integer byte, case-sensitive ID or label; no aliases or coercion.
   * @returns A named value or null for unset; unknown non-sentinel numeric codes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid input or unknown/ambiguous names.
   */
  static resolveModB(input: number | string | null): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_mod_slot> | null {
    return resolveNullableEnum(catalogs.fm_synth_6_0_1_operator_mod_slot, input, 0, validationAt('FMSynthOperatorParameters.resolveModB'));
  }
  #values: Required<FMSynthOperatorParametersOptions>;
  /** Copy complete numeric controls into independent state.
   * @param values - All seven fields; enum inputs must be known catalog codes.
   * @throws {@link M8ValidationError} for invalid types, fields, bounds or enum choices.
   * @remarks Copy an existing operator independently, preserving unknown file codes.
   */
  constructor(values?: FMSynthOperatorParametersOptions);
  /** Copy an existing operator independently, preserving unknown file codes. */
  constructor(values: FMSynthOperatorParameters);
  constructor(values: FMSynthOperatorParametersOptions | FMSynthOperatorParameters = {}) {
    assertDomainInput(values, 'FMSynthOperatorParameters');
    super();
    const input = values instanceof FMSynthOperatorParameters ? {...values.#values}
      : authoringOptions(values, 'FMSynthOperatorParameters', ['shape','ratio','ratioFine','level','feedback','modA','modB']);
    this.#values = validated('FMSynthOperatorParameters', values instanceof FMSynthOperatorParameters || preservesEnums(values) ? input : completeDefaults(input,canonicalDefaults<Required<FMSynthOperatorParametersOptions>>('instrument/6.0.1/fm',['parameters', 'operators', 0]))) as unknown as Required<FMSynthOperatorParametersOptions>;
    if (this.#values.modA === 0) this.#values = {...this.#values, modA: null};
    if (this.#values.modB === 0) this.#values = {...this.#values, modB: null};

    if (!(values instanceof FMSynthOperatorParameters) && !preservesEnums(values)) {
      requireFMRatio(this.#values.ratio, 'ratio');
      requireFMRatio(this.#values.ratioFine, 'ratioFine');
      requireKnownEnum(atValidationPath('FMSynthOperatorParameters.shape', () => FMSynthOperatorParameters.resolveShape(this.#values.shape)), 'FMSynthOperatorParameters.shape');
      if (this.#values.modA !== null) { const choice=atValidationPath('FMSynthOperatorParameters.modA', () => FMSynthOperatorParameters.resolveModA(this.#values.modA)); if(choice) requireKnownEnum(choice, 'FMSynthOperatorParameters.modA'); }
      if (this.#values.modB !== null) { const choice=atValidationPath('FMSynthOperatorParameters.modB', () => FMSynthOperatorParameters.resolveModB(this.#values.modB)); if(choice) requireKnownEnum(choice, 'FMSynthOperatorParameters.modB'); }
    }
    exposeAccessors(this, ['shape','ratio','ratioFine','level','feedback','modA','modB']);
    Object.freeze(this);
    registerDomainInstance(this, FMSynthOperatorParameters.prototype);
  }
  #set(key: keyof FMSynthOperatorParametersOptions, value: number | null): void {
    if(value===undefined) throw validationError(`FMSynthOperatorParameters.${key}`,'an explicitly assigned value');
    const next = {...this.#values, [key]: value};
    validateConstructor('FMSynthOperatorParameters', next);
    this.#values = next;
  }
  /** Immutable named value; assignments require a known numeric catalog code. */
  get shape(): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_shape> { return enumValue(catalogs.fm_synth_6_0_1_operator_shape, this.#values.shape); }
  set shape(value: number) { requireKnownEnum(atValidationPath('FMSynthOperatorParameters.shape', () => FMSynthOperatorParameters.resolveShape(value)), 'FMSynthOperatorParameters.shape'); this.#set('shape', value); }
  /** Coarse RATIO. Assign an integer from 0 through 99 (decimal); invalid edits are atomic. Loaded values outside this range remain readable and copyable. */
  get ratio(): number { return this.#values.ratio; }
  set ratio(value: number) { requireFMRatio(value, 'ratio'); this.#set('ratio', value); }
  /** FINE. Assign an integer from 0 through 99 (decimal); invalid edits are atomic. Loaded values outside this range remain readable and copyable. */
  get ratioFine(): number { return this.#values.ratioFine; }
  set ratioFine(value: number) { requireFMRatio(value, 'ratioFine'); this.#set('ratioFine', value); }
  /** Operator level byte. Assign an integer byte; invalid edits are atomic. */
  get level(): number { return this.#values.level; }
  set level(value: number) { this.#set('level', value); }
  /** Operator feedback byte. Assign an integer byte; invalid edits are atomic. */
  get feedback(): number { return this.#values.feedback; }
  set feedback(value: number) { this.#set('feedback', value); }
  /** Immutable named value or null for unset. Assign a known numeric code or null; the stored unset code normalizes to null. Unknown non-sentinel file codes survive reading/copying. */
  get modA(): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_mod_slot> | null { return this.#values.modA === null ? null : enumValue(catalogs.fm_synth_6_0_1_operator_mod_slot, this.#values.modA); }
  set modA(value: number | null) {
    if (value !== null && typeof value !== 'number') throw validationError('FMSynthOperatorParameters.modA', 'a known numeric code or null for unset');
    const choice=atValidationPath('FMSynthOperatorParameters.modA', () => FMSynthOperatorParameters.resolveModA(value));
    if (choice) requireKnownEnum(choice, 'FMSynthOperatorParameters.modA'); this.#set('modA', choice?.value ?? null);
  }
  /** Immutable named value or null for unset. Assign a known numeric code or null; the stored unset code normalizes to null. Unknown non-sentinel file codes survive reading/copying. */
  get modB(): EnumValue<typeof catalogs.fm_synth_6_0_1_operator_mod_slot> | null { return this.#values.modB === null ? null : enumValue(catalogs.fm_synth_6_0_1_operator_mod_slot, this.#values.modB); }
  set modB(value: number | null) {
    if (value !== null && typeof value !== 'number') throw validationError('FMSynthOperatorParameters.modB', 'a known numeric code or null for unset');
    const choice=atValidationPath('FMSynthOperatorParameters.modB', () => FMSynthOperatorParameters.resolveModB(value));
    if (choice) requireKnownEnum(choice, 'FMSynthOperatorParameters.modB'); this.#set('modB', choice?.value ?? null);
  }
  /** Decimal coarse.fine text, with two fine digits; null for bytes above 99.
   * @remarks Matches the recorded 99.98 through 93.92 examples. This is formatting,
   * not a computed frequency ratio; special-value behavior is not inferred.
   */
  get ratioDisplay(): string | null {
    return this.ratio > 99 || this.ratioFine > 99 ? null : `${this.ratio}.${String(this.ratioFine).padStart(2, '0')}`;
  }
  /** Return an independent copy, including unknown stored enum codes.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): FMSynthOperatorParameters { requireDomainInstance(this, FMSynthOperatorParameters.prototype, validationAt('FMSynthOperatorParameters.clone')); return new FMSynthOperatorParameters(this); }
  /** @internal */
  [cloneDomain](): FMSynthOperatorParameters { return this.clone(); }
}
function fmOperatorInput(operator: FMSynthOperatorParameters): FMSynthOperatorParametersOptions {
  return {shape: operator.shape.value, ratio: operator.ratio, ratioFine: operator.ratioFine,
    level: operator.level, feedback: operator.feedback, modA: operator.modA?.value ?? null, modB: operator.modB?.value ?? null};
}
/** Numeric constructor overrides for {@link FMSynthParameters}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface FMSynthParametersOptions {
  /** Known algorithm code. */
  readonly algorithm?: number;
  /** Exactly four complete operator records, in A–D order. */
  readonly operators?: FixedTuple<FMSynthOperatorParametersOptions, (typeof collectionSizes)['FMSynth']['parameters.operators']>;
  /** Exactly four FM modulation values, distinct from Instrument.modulators. */
  readonly modValues?: FixedTuple<number, (typeof collectionSizes)['FMSynth']['parameters.modValues']>;
}
const fmSynthParameterInstances = new WeakSet<object>();
/** Editable FM algorithm, four owned operators and four FM modulation values.
 * @category Instruments
 * @remarks Collections cannot grow, shrink or replace elements directly. Edit operator
 * fields and use setModValue. Copies preserve unknown file enums and own all state.
 */
export class FMSynthParameters extends DomainObject {
  /** Resolve an algorithm by numeric code, canonical ID or exact schema label.
   * @param input - Integer byte, case-sensitive ID or label.
   * @returns An immutable named value; unknown numeric codes remain unnamed.
   * @throws {@link M8ValidationError} for invalid input or unknown/ambiguous names.
   */
  static resolveAlgorithm(input: number | string): EnumValue<typeof catalogs.fm_synth_6_0_1_algorithm> {
    return resolveEnum(catalogs.fm_synth_6_0_1_algorithm, input, validationAt('FMSynthParameters.resolveAlgorithm'));
  }
  #algorithm: number;
  #operators: FixedTuple<FMSynthOperatorParameters, (typeof collectionSizes)['FMSynth']['parameters.operators']>;
  #modValues: Required<FMSynthParametersOptions>['modValues'];
  /** Complete omitted numeric controls from M8 defaults and own independent state.
   * @param values - Algorithm, four operator records and four FM modulation bytes.
   * @throws {@link M8ValidationError} for invalid shapes, counts, numbers or enum choices.
   * @remarks Copy existing parameters independently, preserving unknown file enum codes.
   */
  constructor(values?: FMSynthParametersOptions);
  /** Copy existing parameters independently, preserving unknown file enum codes. */
  constructor(values: FMSynthParameters);
  constructor(values: FMSynthParametersOptions | FMSynthParameters = {}) {
    assertDomainInput(values, 'FMSynthParameters');
    super();
    const preserve = values instanceof FMSynthParameters || preservesEnums(values);
    const input = values instanceof FMSynthParameters ? values.#input() : preservesEnums(values) ? values : completeDefaults(authoringOptions(values, 'FMSynthParameters', ['algorithm','operators','modValues']),canonicalDefaults<Required<FMSynthParametersOptions>>('instrument/6.0.1/fm',['parameters']));
    // Capture entries once and reject forged instances at their public location
    // before the generic storage projection traverses the captured values.
    const operators = Array.isArray(input.operators) ? Array.prototype.map.call(input.operators, (operator: unknown,index: number) => {
      atValidationPath(validationAt('FMSynthParameters','operators',index), () => assertDomainInput(operator, 'FMSynthOperatorParameters'));
      if(operator===undefined) throw validationError(`FMSynthParameters.operators[${index}]`,'a present operator');
      const owned=atValidationPath(validationAt('FMSynthParameters','operators',index),()=>new FMSynthOperatorParameters(preserve ? preserveEnums(operator as object) as FMSynthOperatorParametersOptions : operator as FMSynthOperatorParametersOptions));return fmOperatorInput(owned);
    }) : input.operators;
    const v = validated('FMSynthParameters', {...input, operators}) as unknown as Required<FMSynthParametersOptions>;
    if (!preserve) requireKnownEnum(atValidationPath('FMSynthParameters.algorithm', () => FMSynthParameters.resolveAlgorithm(v.algorithm)), 'FMSynthParameters.algorithm');
    this.#algorithm = v.algorithm;
    this.#operators = Object.freeze(v.operators.map((operator,index) => atValidationPath(validationAt('FMSynthParameters','operators',index), () => new FMSynthOperatorParameters(preserve ? preserveEnums({...operator}) : operator)))) as unknown as FixedTuple<FMSynthOperatorParameters, (typeof collectionSizes)['FMSynth']['parameters.operators']>;
    this.#modValues = stableCollection([...v.modValues]) as Required<FMSynthParametersOptions>['modValues'];
    fmSynthParameterInstances.add(this);
    exposeAccessors(this, ['algorithm','operators','modValues']);
    Object.freeze(this);
    registerDomainInstance(this, FMSynthParameters.prototype);
  }
  #input(): Required<FMSynthParametersOptions> {
    return {algorithm: this.#algorithm, operators: this.#operators.map(fmOperatorInput) as unknown as Required<FMSynthParametersOptions>['operators'], modValues: this.#modValues};
  }
  /** Immutable named algorithm; assignments require a known catalog code. */
  get algorithm(): EnumValue<typeof catalogs.fm_synth_6_0_1_algorithm> { return enumValue(catalogs.fm_synth_6_0_1_algorithm, this.#algorithm); }
  set algorithm(value: number) {
    requireKnownEnum(atValidationPath('FMSynthParameters.algorithm', () => FMSynthParameters.resolveAlgorithm(value)), 'FMSynthParameters.algorithm');
    validateConstructor('FMSynthParameters', {...this.#input(), algorithm: value});
    this.#algorithm = value;
  }
  /** Four independently owned editable operators in A–D order; the tuple cannot be replaced. */
  get operators(): FixedTuple<FMSynthOperatorParameters, (typeof collectionSizes)['FMSynth']['parameters.operators']> { return this.#operators; }
  /** Stable read-only four-value collection. Use setModValue to edit an FM modulation value. */
  get modValues(): Required<FMSynthParametersOptions>['modValues'] { return this.#modValues; }
  /** Atomically edit one of the four FM modulation bytes.
   * @param index - Zero-based index 0–3, corresponding to MOD 1–4.
   * @param value - Integer byte 0–255.
   * @throws {@link M8ValidationError} for an invalid index or value.
   */
  setModValue(index: number, value: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.#modValues.length)
      throw validationError(validationAt('FMSynthParameters.setModValue', 'index'), `an integer from 0 through ${this.#modValues.length - 1}`);
    const next = [...this.#modValues]; next[index] = value;
    validateConstructor('FMSynthParameters', {...this.#input(), modValues: next});
    this.#modValues = updateCollection(this.#modValues, next) as Required<FMSynthParametersOptions>['modValues'];
  }
  /** Independently copy the algorithm, all operator controls and FM modulation values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): FMSynthParameters { requireDomainInstance(this, FMSynthParameters.prototype, validationAt('FMSynthParameters.clone')); return new FMSynthParameters(this); }
  /** @internal */
  [cloneDomain](): FMSynthParameters { return this.clone(); }
}
/** FMSynth instrument with editable common properties and owned components.
 * @category Instruments
 */
export class FMSynth extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.fm_synth> {
    return resolveEnum(modulationDestinations.fm_synth, input, validationAt('FMSynth.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'fm_synth';
  /** Owned FM parameters. Assignment independently copies an existing instance,
   * including all operators and FM modulation values. Unknown stored enums and
   * ratio outliers survive copying. Prior references remain detached; other
   * controls, MIDI mappings and source provenance are unchanged.
   * @throws {@link M8ValidationError} for invalid assignments, before changing state.
   */
  get parameters(): FMSynthParameters { return fmSynthParameterOwners.get(this)!; }
  set parameters(value: FMSynthParameters) {
    if(!fmSynthParameterInstances.has(value)) throw validationError('FMSynth.parameters', 'an FMSynthParameters instance');
    const next = new FMSynthParameters(value);
    fmSynthParameterOwners.set(this, next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'fm_synth'> { return super.filter as FilterParameters<'fm_synth'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete numeric FMSynthOptions with owned components, or an existing FMSynth to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: FMSynthOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: FMSynth, schema?: SchemaOptions);
  constructor(values: FMSynthOptions | FMSynth = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'FMSynth');
    super(); bindSchema(this,'instrument',schema,'FMSynth',values instanceof FMSynth?values:undefined); initializeInstrument(this, 'fm_synth', values instanceof FMSynth || preservesEnums(values) ? values : instrumentAuthoringValues('fm_synth',values,this.schema));
    registerDomainInstance(this, FMSynth.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link Hypersynth}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface HypersynthOptions extends AudioInstrumentOptions {
  /** Independently copied parameters. Construct them with a chord bank and selected index. */
  readonly parameters?: HypersynthParametersOptions | HypersynthParameters;
}
/** @internal Complete storage validation shape for an Instrument record. */
export type HypersynthState = Extract<I, {type: 'hypersynth'}>;
/** Supported Hypersynth Instrument record layouts, distinct from firmware versions.
 * @category Instruments
 */
export type HypersynthSchemaVersion = SchemaVersion<'instrument'>;
/** @internal Current-note bytes are stored separately from the editable bank. */
interface HypersynthCurrentChord {
  /** Stored current chord index byte. */
  readonly index: number;
  /** Six stored interval bytes, independent of the chord bank. */
  readonly intervals: FixedTuple<number, (typeof collectionSizes)['Hypersynth']['parameters.currentChord.intervals']>;
}
/** @internal Storage record; preserve the complete enablement byte. */
export interface ChordState {
  /** Stored enablement byte; all bits are preserved. */
  readonly enabledIntervals: number;
  /** Six stored interval bytes. */
  readonly intervals: FixedTuple<number, (typeof collectionSizes)['Hypersynth']['parameters.chords.*.intervals']>;
}
/** Authoring inputs for six independently enabled chord intervals.
 * @category Instruments
 */
export interface ChordOptions {
  /** Exactly six value/enabled inputs, copied into independently editable intervals. */
  readonly intervals?: FixedTuple<ChordIntervalOptions, (typeof collectionSizes)['Chord']['intervals']>;
}
/** Optional inputs for one editable interval; enablement is independent of its value.
 * @category Instruments
 */
export interface ChordIntervalOptions {
  /** Stored integer interval byte (0–255). */
  readonly value?: number;
  /** Whether this interval is enabled. */
  readonly enabled?: boolean;
}
const chordIntervalChanged = new WeakMap<ChordInterval, (field: 'value' | 'enabled') => void>();
const chordState = new WeakMap<Chord, () => ChordState>();
const hydrateChord = Symbol('hydrateChord');
const chordChanged = new WeakMap<Chord, (index: number, field: 'value' | 'enabled') => void>();
const hydrateHypersynthParameters = Symbol('hydrateHypersynthParameters');
const hypersynthParameterVersions = new WeakMap<HypersynthParameters, HypersynthSchemaVersion>();
const hypersynthState = new WeakMap<HypersynthParameters, () => HypersynthParametersState>();
function hypersynthStateOf(value: HypersynthParameters): HypersynthParametersState { return hypersynthState.get(value)!(); }
/** Internal storage adapter for preservation checks and future serialization. @internal */
export function hypersynthStoredValues(value: HypersynthParameters): HypersynthParametersState {
  return immutableSnapshot(hypersynthStateOf(value)) as HypersynthParametersState;
}
/** Editable interval in an M8 six-interval chord. Disabling it retains its numeric value.
 * @category Instruments
 */
export class ChordInterval extends DomainObject {
  #value: number;
  #enabled: boolean;
  /** Independently copy an interval or complete inputs.
   * @param values - Stored byte value and boolean enablement.
   * @throws {@link M8ValidationError} for invalid values or types.
   */
  constructor(values: ChordIntervalOptions = {}) {
    assertDomainInput(values, 'ChordInterval');
    super();
    const input=authoringOptions(values instanceof ChordInterval ? {value:values.value,enabled:values.enabled}:values,'ChordInterval',['value','enabled']);
    const v=validated('ChordInterval', values instanceof ChordInterval ? input : completeDefaults(input,canonicalDefaults<Required<ChordIntervalOptions>>('instrument/6.0.1/hyp',['parameters','chords',0,'intervals',0]))) as Required<ChordIntervalOptions>;
    this.#value = v.value; this.#enabled = v.enabled;
    exposeAccessors(this, ['value','enabled']); Object.freeze(this);
    registerDomainInstance(this, ChordInterval.prototype);
  }
  /** Stored byte (0–255). Editing never changes enablement. */
  get value(): number { return this.#value; }
  set value(value: number) {
    if(typeof value!=='number') throw validationError('ChordInterval.value','an integer byte from 0 through 255');
    validateConstructor('ChordInterval', {value, enabled: this.#enabled});
    this.#value = value; chordIntervalChanged.get(this)?.('value');
  }
  /** Read-only enabled state. Use enable() or disable(); the stored interval value is retained. */
  get enabled(): boolean { return this.#enabled; }
  #setEnabled(enabled: boolean) {
    validateConstructor('ChordInterval', {value: this.#value, enabled});
    this.#enabled = enabled; chordIntervalChanged.get(this)?.('enabled');
  }
  /** Enable this interval, synchronizing its owning chord without changing its value. */
  enable(): void { this.#setEnabled(true); }
  /** Disable this interval, synchronizing its owning chord without changing its value. */
  disable(): void { this.#setEnabled(false); }
  /** Copy this interval without an owning chord or synchronization callbacks.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): ChordInterval { requireDomainInstance(this, ChordInterval.prototype, validationAt('ChordInterval.clone')); return new ChordInterval(this); }
  /** @internal */
  [cloneDomain](): ChordInterval { return this.clone(); }
}
/** Six owned editable intervals, indexed 0–5 and iterable in order.
 * @category Instruments
 * @remarks The collection cannot grow, shrink or replace intervals. Extra enablement bits
 * are retained internally. This class currently models the M8 Hypersynth chord layout.
 */
export class Chord extends DomainObject implements Iterable<ChordInterval> {
  /** Numeric lookup; out-of-range indices return undefined. Slots cannot be replaced. */
  readonly [index: number]: ChordInterval | undefined;
  #intervals: readonly ChordInterval[];
  #upperBits: number;
  /** First owned interval. */
  declare readonly 0: ChordInterval;
  /** Second owned interval. */
  declare readonly 1: ChordInterval;
  /** Third owned interval. */
  declare readonly 2: ChordInterval;
  /** Fourth owned interval. */
  declare readonly 3: ChordInterval;
  /** Fifth owned interval. */
  declare readonly 4: ChordInterval;
  /** Sixth owned interval. */
  declare readonly 5: ChordInterval;
  /** Independently copy authoring inputs.
   * @param values - Six value/enabled inputs.
   * @throws {@link M8ValidationError} for invalid numbers, types or collection size.
   * @remarks Independently copy all six intervals and retained enablement bits.
   */
  constructor(values?: ChordOptions);
  /** Independently copy all six intervals and retained enablement bits. */
  constructor(values: Chord);
  constructor(values: ChordOptions | Chord = {}) {
    assertDomainInput(values, 'Chord');
    super();
    let v: ChordState;
    if (values instanceof Chord) v = chordState.get(values)!();
    else {
      const options = completeDefaults(authoringOptions(values, 'Chord', ['intervals']),canonicalDefaults<Required<ChordOptions>>('instrument/6.0.1/hyp',['parameters','chords',0]));
      if (!Array.isArray(options.intervals) || options.intervals.length !== collectionSizes.Chord.intervals)
        throw validationError('Chord.intervals', 'exactly six interval inputs');
      const entries = Array.from(options.intervals, (entry, index) => {
        try { if(entry===undefined) throw validationError('ChordInterval','a present interval');return new ChordInterval(entry as ChordIntervalOptions); }
        catch (error) {
          if (error instanceof M8ValidationError) throw rebaseValidationError(error, `Chord.intervals[${index}]`);
          throw error;
        }
      });
      // Both 6.5.x/6.6.x HYP_DEFAULT fixtures retain bits 6–7 set in all 16 chords.
      v = {enabledIntervals: entries.reduce((mask, entry, i) => mask | (entry.enabled ? 1 << i : 0), 0xC0),
        intervals: entries.map(entry => entry.value) as unknown as ChordState['intervals']};
    }
    v = validated('Chord', v);
    this.#upperBits = v.enabledIntervals & ~((1 << collectionSizes.Chord.intervals) - 1);
    this.#intervals = Object.freeze(v.intervals.map((value,index) => {
      const interval = new ChordInterval({value, enabled: !!(v.enabledIntervals & (1 << index))});
      chordIntervalChanged.set(interval, field => chordChanged.get(this)?.(index, field));
      Object.defineProperty(this, index, {enumerable:true, value:interval});
      return interval;
    }));
    chordState.set(this, () => ({enabledIntervals: this.#intervals.reduce((mask,n,i) => mask | (n.enabled ? 1 << i : 0), this.#upperBits), intervals: this.#intervals.map(n => n.value) as unknown as ChordState['intervals']}));
    Object.freeze(this);
    registerDomainInstance(this, Chord.prototype);
  }
  /** @internal Restore the original enablement byte independently of public inputs. */
  static [hydrateChord](values: ChordState): Chord {
    const v = validated('Chord', values);
    const result = new Chord({intervals: v.intervals.map((value, i) => ({value, enabled: !!(v.enabledIntervals & (1 << i))})) as unknown as ChordOptions['intervals']});
    result.#upperBits = v.enabledIntervals & ~((1 << collectionSizes.Chord.intervals) - 1);
    return result;
  }
  /** Fixed schema-defined interval count. */
  get length(): 6 { return collectionSizes.Chord.intervals; }
  /** Iterate the six owned intervals in order. */
  [Symbol.iterator](): IterableIterator<ChordInterval> { return this.#intervals[Symbol.iterator](); }
  /** Independently copy every interval and retained enablement bits, detached from a bank.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Chord { requireDomainInstance(this, Chord.prototype, validationAt('Chord.clone')); return new Chord(this); }
  /** @internal */
  [cloneDomain](): Chord { return this.clone(); }
}
/** Optional numeric and chord overrides for {@link HypersynthParameters}.
 * @category Instruments
 * @remarks No defaults are inferred. Supply each chord only once; new construction initializes the current-interval record from the selected bank entry.
 */
export interface HypersynthParametersOptions {
  /** Known shape code for layout 6.0.2; undefined is required for layout 6.0.1. */
  readonly shape?: number | undefined;
  /** Shift byte. */
  readonly shift?: number;
  /** Swarm byte. */
  readonly swarm?: number;
  /** Width byte. */
  readonly width?: number;
  /** Suboscillator byte. */
  readonly subosc?: number;
  /** Stored scale reference byte. Resolving a scale name requires separate Song context. */
  readonly scaleIndex?: number;
  /** Selected bank index, 0–15. New construction derives current-interval bytes from this chord. */
  readonly currentChordIndex?: number;
  /** Exactly 16 chord inputs, copied into owned editable Chord instances. */
  readonly chords?: FixedTuple<ChordOptions, (typeof collectionSizes)['Hypersynth']['parameters.chords']>;
}
/** @internal Storage validation and lossless hydration input, never public authoring options. */
export interface HypersynthParametersState extends Omit<Required<HypersynthParametersOptions>, 'currentChordIndex' | 'chords' | 'shape'>, Pick<HypersynthParametersOptions,'shape'> {
  readonly currentChord: HypersynthCurrentChord;
  readonly chords: FixedTuple<ChordState, (typeof collectionSizes)['Hypersynth']['parameters.chords']>;
}
/** @internal Reader/copy bridge. Validates storage without authoring-time normalization. */
export function hypersynthParametersFromValues(values: HypersynthParametersState, schemaVersion: HypersynthSchemaVersion): HypersynthParameters {
  return HypersynthParameters[hydrateHypersynthParameters](values, schemaVersion);
}
/** Editable Hypersynth controls and a fixed bank of 16 owned chords.
 * @category Instruments
 * @remarks Reading and copying preserve unknown shape codes and all chord bytes.
 * New shape assignments require known options and layout 6.0.2. No layout conversion occurs.
 */
export class HypersynthParameters extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  /** Resolve a shape from the layout 6.0.2 catalog without editing or upgrading an object.
   * @param input - Integer byte, canonical ID or exact M8 label.
   * @returns An immutable named value; unknown numeric codes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid input or unknown/ambiguous names.
   */
  static resolveShape(input: number | string): EnumValue<typeof catalogs.hypersynth_6_0_2_shape> {
    return resolveEnum(catalogs.hypersynth_6_0_2_shape, input, validationAt('HypersynthParameters.resolveShape'));
  }
  #schemaVersion: HypersynthSchemaVersion;
  #values: HypersynthParametersState;
  #chords: FixedTuple<Chord, (typeof collectionSizes)['Hypersynth']['parameters.chords']>;
  /** Complete omitted controls from M8 defaults using an explicit record layout.
   * @param values - Numeric controls, sixteen chord definitions and currentChordIndex. Current-interval bytes are derived from the selected chord.
   * @param schema - Explicit instrument schema or firmware selection; copies retain their context.
   * @throws {@link M8ValidationError} for invalid fields, counts, numbers, choices or layout mismatch.
   */
  constructor(values: HypersynthParametersOptions | undefined, schema: SchemaOptions);
  /** Independently copy existing parameters, retaining layout and unknown file values. */
  constructor(values: HypersynthParameters, schema?: SchemaOptions);
  constructor(values: HypersynthParametersOptions | HypersynthParameters = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'HypersynthParameters');
    super();
    const copy = values instanceof HypersynthParameters;
    const layout = bindSchema(this,'hypersynthParameters',schema,'HypersynthParameters',copy?values:undefined).version as HypersynthSchemaVersion;
    this.#schemaVersion = layout;
    let v: HypersynthParametersState;
    if (copy) {
      v = validated('HypersynthParameters', values.#values);
    } else {
      const supplied = authoringOptions(values, 'HypersynthParameters', ['shape','shift','swarm','width','subosc','scaleIndex','currentChordIndex','chords']);
      const defaults=canonicalDefaults<HypersynthParametersOptions>(`instrument/${layout}/hyp`,['parameters']);
      const options={...supplied,...completeDefaults(supplied,defaults)};
      const {currentChordIndex, chords, ...fields} = options;
      if (typeof currentChordIndex !== 'number' || !Number.isInteger(currentChordIndex) || currentChordIndex < 0 || currentChordIndex >= collectionSizes.Hypersynth['parameters.chords'])
        throw validationError('HypersynthParameters.currentChordIndex', 'an integer from 0 through 15');
      // Validate and detach the bank before using its selected entry. Placeholder
      // intervals are storage-valid and never escape; there is no caller-provided duplicate.
      if (!Array.isArray(chords) || chords.length !== collectionSizes.Hypersynth['parameters.chords'])
        throw validationError('HypersynthParameters.chords', 'exactly 16 chord inputs');
      const bank = Array.from(chords, (entry, index) => {
        try { if(entry===undefined) throw validationError('Chord','a present chord');return chordState.get(new Chord(entry as ChordOptions))!(); }
        catch (error) {
          if (error instanceof M8ValidationError) throw rebaseValidationError(error, `HypersynthParameters.chords[${index}]`);
          throw error;
        }
      });
      const checked = validated('HypersynthParameters', {...fields, chords: bank, currentChord: {
        index: currentChordIndex, intervals: Array(collectionSizes.Hypersynth['parameters.currentChord.intervals']).fill(0),
      }}) as unknown as HypersynthParametersState;
      v = {...checked, currentChord: {index: currentChordIndex, intervals: [...checked.chords[currentChordIndex]!.intervals] as HypersynthCurrentChord['intervals']}};
    }
    if ((!schemaEntry(this.schema).capabilities.hypersynthShapeCatalog) !== (v.shape === undefined))
      throw validationError('HypersynthParameters.shape', layout === '6.0.1' ? 'undefined for layout 6.0.1' : 'a shape code for layout 6.0.2');
    if (v.shape !== undefined && !copy)
      requireKnownEnum(atValidationPath('HypersynthParameters.shape', () => HypersynthParameters.resolveShape(v.shape!)), 'HypersynthParameters.shape');
    this.#values = immutableSnapshot(v) as HypersynthParametersState;
    this.#chords = Object.freeze(v.chords.map((record, slot) => {
      const chord = Chord[hydrateChord](record);
      chordChanged.set(chord, (index, field) => this.#updateChord(chord, slot, index, field));
      return chord;
    })) as FixedTuple<Chord, (typeof collectionSizes)['Hypersynth']['parameters.chords']>;
    hypersynthState.set(this, () => this.#values);
    hypersynthParameterVersions.set(this, layout);
    exposeAccessors(this, ['shape','shift','swarm','width','subosc','scaleIndex','currentChordIndex','currentChord','chords']);
    Object.freeze(this);
    registerDomainInstance(this, HypersynthParameters.prototype);
  }
  #updateChord(chord: Chord, slot: number, intervalIndex: number, field: 'value' | 'enabled'): void {
        const bank = this.#values.chords.map((entry, i) => i === slot ? chordState.get(chord)!() : entry) as unknown as HypersynthParametersState['chords'];
        let current = this.#values.currentChord;
        if (field === 'value' && slot === current.index) {
          const intervals = [...current.intervals]; intervals[intervalIndex] = bank[slot]!.intervals[intervalIndex]!;
          current = {index: current.index, intervals: Object.freeze(intervals) as HypersynthCurrentChord['intervals']};
        }
        this.#values = {...this.#values, chords: Object.freeze(bank), currentChord: current};
  }
  #set(key: 'shape' | 'shift' | 'swarm' | 'width' | 'subosc' | 'scaleIndex', value: number): void {
    const next = {...this.#values, [key]: value};
    validateConstructor('HypersynthParameters', next);
    this.#values = next;
  }
  /** Immutable named shape, or undefined for layout 6.0.1.
   * @remarks Assignments require layout 6.0.2 and a known code. Unknown file codes survive reading and copying.
   */
  get shape(): EnumValue<typeof catalogs.hypersynth_6_0_2_shape> | undefined {
    return this.#values.shape === undefined ? undefined : enumValue(catalogs.hypersynth_6_0_2_shape, this.#values.shape);
  }
  set shape(value: number) {
    if (!schemaEntry(this.schema).capabilities.hypersynthShapeCatalog) throw validationError('HypersynthParameters.shape', 'layout 6.0.2; shape is unsupported in layout 6.0.1');
    requireKnownEnum(atValidationPath('HypersynthParameters.shape', () => HypersynthParameters.resolveShape(value)), 'HypersynthParameters.shape');
    this.#set('shape', value);
  }
  /** Shift byte; assignments validate integer storage limits atomically. */
  get shift(): number { return this.#values.shift; }
  set shift(value: number) { this.#set('shift', value); }
  /** Swarm byte; assignments validate integer storage limits atomically. */
  get swarm(): number { return this.#values.swarm; }
  set swarm(value: number) { this.#set('swarm', value); }
  /** Width byte; assignments validate integer storage limits atomically. */
  get width(): number { return this.#values.width; }
  set width(value: number) { this.#set('width', value); }
  /** Suboscillator byte; assignments validate integer storage limits atomically. */
  get subosc(): number { return this.#values.subosc; }
  set subosc(value: number) { this.#set('subosc', value); }
  /** Stored scale reference byte; assignments validate integer storage limits atomically. */
  get scaleIndex(): number { return this.#values.scaleIndex; }
  set scaleIndex(value: number) { this.#set('scaleIndex', value); }
  /** Selected bank index. Assign an integer 0–15 to select and copy its six values into the current-interval record.
   * @remarks Unknown original indices survive reading/copying. Reassigning a valid index explicitly synchronizes all six values.
   */
  get currentChordIndex(): number { return this.#values.currentChord.index; }
  set currentChordIndex(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.#chords.length)
      throw validationError('HypersynthParameters.currentChordIndex', 'an integer from 0 through 15');
    this.#values = {...this.#values, currentChord: {index, intervals: Object.freeze([...chordState.get(this.#chords[index]!)!().intervals]) as HypersynthCurrentChord['intervals']}};
  }
  /** Selected bank object, or undefined for an unknown original index. The reference cannot be assigned. */
  get currentChord(): Chord | undefined { return this.#chords[this.currentChordIndex]; }
  /** Fixed bank of 16 owned editable chords. Entries cannot be replaced. */
  get chords(): FixedTuple<Chord, (typeof collectionSizes)['Hypersynth']['parameters.chords']> { return this.#chords; }
  /** Independently copy scalar controls and both chord regions, retaining the record layout.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): HypersynthParameters { requireDomainInstance(this, HypersynthParameters.prototype, validationAt('HypersynthParameters.clone')); return HypersynthParameters[hydrateHypersynthParameters](this.#values, this.#schemaVersion); }
  /** @internal Restore independently stored records without applying authoring rules. */
  static [hydrateHypersynthParameters](values: HypersynthParametersState, schemaVersion: HypersynthSchemaVersion): HypersynthParameters {
    const v = validated('HypersynthParameters', values);
    const context=selectSchema('hypersynthParameters',{schemaVersion},'HypersynthParameters');
    const hasShape=!!schemaEntry(context).capabilities.hypersynthShapeCatalog;
    if (hasShape !== (v.shape !== undefined))
      throw validationError('HypersynthParameters.shape', hasShape ? 'a stored shape code' : 'undefined for a layout without shape');
    const {currentChord, ...fields} = v;
    const result = new HypersynthParameters({...fields,
      chords: v.chords.map(record => ({intervals: record.intervals.map((value, i) => ({value, enabled: !!(record.enabledIntervals & (1 << i))}))})) as unknown as HypersynthParametersOptions['chords'],
      shape: hasShape ? 0 : undefined, currentChordIndex: 0,
    }, {schemaVersion});
    // Owned Chords and their callbacks already exist. Callbacks read #values at
    // edit time, so restoring the original record also preserves later synchronization.
    result.#values = immutableSnapshot(v) as HypersynthParametersState;
    result.#chords = Object.freeze(v.chords.map((record, slot) => {
      const chord = Chord[hydrateChord](record);
      chordChanged.set(chord, (index, field) => result.#updateChord(chord, slot, index, field));
      return chord;
    })) as FixedTuple<Chord, (typeof collectionSizes)['Hypersynth']['parameters.chords']>;
    return result;
  }
  /** @internal */
  [cloneDomain](): HypersynthParameters { return this.clone(); }
}
/** Hypersynth instrument with editable common properties and owned components.
 * @category Instruments
 */
export class Hypersynth extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.hypersynth> {
    return resolveEnum(modulationDestinations.hypersynth, input, validationAt('Hypersynth.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'hypersynth';
  /** Owned Hypersynth parameters. Assignment independently copies a compatible
   * instance, preserving unknown codes, all chord bytes and current-record mismatches.
   * The installed schema layout must match; no conversion occurs. Old references
   * stay detached, and other controls, MIDI mappings and provenance are unchanged.
   * @throws {@link M8ValidationError} for invalid instances or incompatible layouts,
   * before changing state.
   */
  get parameters(): HypersynthParameters { return hypersynthParameterOwners.get(this)!; }
  set parameters(value: HypersynthParameters) {
    if(!hypersynthState.has(value)) throw validationError('Hypersynth.parameters', 'a HypersynthParameters instance');
    requireSchema(value,this.schema,'hypersynthParameters','Hypersynth.parameters');
    const next = new HypersynthParameters(value);
    hypersynthParameterOwners.set(this, next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'hypersynth'> { return super.filter as FilterParameters<'hypersynth'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Explicit shared inputs and version-aware HypersynthParameters, or an existing Hypersynth to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: HypersynthOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: Hypersynth, schema?: SchemaOptions);
  constructor(values: HypersynthOptions | Hypersynth = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Hypersynth');
    super(); bindSchema(this,'instrument',schema,'Hypersynth',values instanceof Hypersynth?values:undefined);
    initializeInstrument(this, 'hypersynth', values instanceof Hypersynth || preservesEnums(values) ? values : instrumentAuthoringValues('hypersynth',values,this.schema));
    registerDomainInstance(this, Hypersynth.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link External}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface ExternalOptions extends AudioInstrumentOptions {
  /** Numeric options or existing parameters; the four custom CCs are independently copied. */
  readonly parameters?: ExternalParametersOptions | ExternalParameters;
}
/** @internal Parsed External values, separate from public authoring inputs. */
export type ExternalState = Extract<I,{type:'external'}>;
/** Complete numeric inputs for a custom MIDI controller setting.
 * @category Instruments
 */
export interface CustomCCOptions<T extends 'external' | 'midi_out' = 'midi_out'> {
  /** Controller number, 0–127 when authoring; MIDI Out also permits null for unset. */
  readonly cc?: T extends 'midi_out' ? number | null : number;
  /** Optional default value, 0–127 or null for unset when authoring. */
  readonly value?: number | null;
}
/** @internal Storage shape shared by both custom CC contexts. */
export type CustomCCState = Required<CustomCCOptions<'midi_out'>>;
// Authoring limits follow MIDI 1.0; storage validation remains byte-wide for lossless reads.
function requireMIDIData(value: unknown, path: string, nullable = false): void {
  if (nullable && value === null) return;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 127)
    throw validationError(path, `an integer from 0 through 127${nullable ? ' or null for unset' : ''}`);
}
function requireMIDIChannel(value: unknown, path: string): void {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 16)
    throw validationError(path, 'an integer MIDI channel from 1 through 16');
}
const customCCContexts = new WeakMap<object, 'external' | 'midi_out'>();
/** Editable custom MIDI CC number and optional default value. No MIDI messages are sent.
 * @category Instruments
 * @remarks Shared by External and MIDI Out. The owning parameters enforce their controller-number policy.
 * Readers and copies retain unknown stored bytes;
 * constructors with numeric inputs and setters enforce MIDI authoring limits.
 */
export class CustomCC<T extends 'external' | 'midi_out' = 'midi_out'> extends DomainObject {
  #values: Required<CustomCCOptions<T>>;
  #instrumentType: 'external' | 'midi_out';
  /** Construct from optional numeric overrides. The default context is MIDI Out, with unset number and value.
   * @param values - Controller number and optional default value; authoring uses 0–127.
   * @param context - MIDI Out permits an unset number; explicit External context requires a number and is normally supplied by its owning parameters.
   * @throws {@link M8ValidationError} for invalid types, ranges, context or fields.
   */
  constructor(values?: CustomCCOptions<T>, ...context: T extends 'midi_out' ? [instrumentType?: T] : [instrumentType: T]);
  /** Copy existing state and its validation policy, including unknown file values. */
  constructor(values: CustomCC<T>);
  constructor(values: CustomCCOptions<T> | CustomCC<T> = {}, instrumentType?: T) {
    assertDomainInput(values, 'CustomCC');
    super();
    const copy = values instanceof CustomCC && instrumentType === undefined;
    this.#instrumentType = copy ? values.#instrumentType : instrumentType === undefined ? 'midi_out' : instrumentType;
    if (this.#instrumentType !== 'external' && this.#instrumentType !== 'midi_out')
      throw validationError('CustomCC.instrumentType', 'external or midi_out');
    const v = validated('CustomCC',
      copy ? {...values.#values} : completeDefaults(authoringOptions(values, 'CustomCC', ['cc','value']),canonicalDefaults<Required<CustomCCOptions<T>>>('instrument/6.0.1/mid',['parameters','cca']))) as unknown as Required<CustomCCOptions<T>>;
    if (!copy && !preservesEnums(values)) {
      requireMIDIData(v.cc, 'CustomCC.cc', this.#instrumentType === 'midi_out');
      requireMIDIData(v.value, 'CustomCC.value', true);
    }
    this.#values = v;
    customCCContexts.set(this, this.#instrumentType);
    exposeAccessors(this, ['cc','value']); Object.freeze(this);
    registerDomainInstance(this, CustomCC.prototype);
  }
  /** Controller number. Assign 0–127; MIDI Out additionally permits null without clearing value. */
  get cc(): Required<CustomCCOptions<T>>['cc'] { return this.#values.cc; }
  set cc(cc: Required<CustomCCOptions<T>>['cc']) {
    requireMIDIData(cc, 'CustomCC.cc', this.#instrumentType === 'midi_out');
    const next = {...this.#values, cc}; validateConstructor('CustomCC', next); this.#values = next;
  }
  /** Default value. Assign 0–127 or null for unset; zero is distinct from unset. */
  get value(): number | null { return this.#values.value; }
  set value(value: number | null) {
    requireMIDIData(value, 'CustomCC.value', true);
    const next = {...this.#values, value}; validateConstructor('CustomCC', next); this.#values = next;
  }
  /** Independently copy the controller number and value, preserving unknown file bytes.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): CustomCC<T> { requireDomainInstance(this, CustomCC.prototype, validationAt('CustomCC.clone')); return new CustomCC<T>(this); }
  /** @internal */
  [cloneDomain](): CustomCC<T> { return this.clone(); }
}
function copyCustomCC<T extends 'external' | 'midi_out'>(value: CustomCC<'external'> | CustomCC<'midi_out'>, context:T, path:string): CustomCC<T> {
  const source=customCCContexts.get(value);
  if(source===undefined) throw validationError(path,'a CustomCC instance');
  try {
    if(source===context) return new CustomCC(value as CustomCC<T>);
    const input={cc:value.cc,value:value.value};
    return (context==='external' ? new CustomCC(input as CustomCCOptions,'external') : new CustomCC(input,'midi_out')) as CustomCC<T>;
  } catch(error) {
    if(error instanceof M8ValidationError) throw rebaseValidationError(error, path);
    throw error;
  }
}
/** Overrides for editable External parameters; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface ExternalParametersOptions {
  /** Known audio-input catalog code when authoring. */
  readonly input?: number;
  /** Known MIDI-port catalog code when authoring. */
  readonly port?: number;
  /** MIDI channel 1–16 when authoring. */
  readonly channel?: number;
  /** Bank 0–127 or null for unset when authoring. */
  readonly bank?: number | null;
  /** Program 0–127 or null for unset when authoring. */
  readonly programChange?: number | null;
  /** Optional overrides for CCA, copied into an owned object. */
  readonly cca?: CustomCCOptions<'external'> | CustomCC<'external'> | CustomCC<'midi_out'>;
  /** Optional overrides for CCB, copied into an owned object. */
  readonly ccb?: CustomCCOptions<'external'> | CustomCC<'external'> | CustomCC<'midi_out'>;
  /** Optional overrides for CCC, copied into an owned object. */
  readonly ccc?: CustomCCOptions<'external'> | CustomCC<'external'> | CustomCC<'midi_out'>;
  /** Optional overrides for CCD, copied into an owned object. */
  readonly ccd?: CustomCCOptions<'external'> | CustomCC<'external'> | CustomCC<'midi_out'>;
}
const externalParameterInstances = new WeakSet<object>();
/** Editable External audio-input and MIDI parameters, with four owned custom CCs.
 * @category Instruments
 * @remarks Numeric authoring and setters enforce known enum choices and MIDI limits.
 * Reading/copying retains unknown bytes. Editing one field never normalizes unrelated fields.
 */
export class ExternalParameters extends DomainObject {
  /** Resolve an input code, canonical ID or exact M8 label without editing.
   * @param input - Integer byte, case-sensitive ID or label.
   * @returns Immutable named value; unknown numeric codes remain unnamed for inspection.
   * @throws {@link M8ValidationError} for invalid numbers or unknown/ambiguous names.
   */
  static resolveInput(input: number | string): EnumValue<typeof catalogs.external_6_0_1_input> {
    return resolveEnum(catalogs.external_6_0_1_input, input, validationAt('ExternalParameters.resolveInput'));
  }
  /** Resolve a port code, canonical ID or exact M8 label without editing.
   * @param input - Integer byte, case-sensitive ID or label.
   * @returns Immutable named value; code 00 retains the canonical NONE label.
   * @throws {@link M8ValidationError} for invalid numbers or unknown/ambiguous names.
   */
  static resolvePort(input: number | string): EnumValue<typeof catalogs.external_6_0_1_port> {
    return resolveEnum(catalogs.external_6_0_1_port, input, validationAt('ExternalParameters.resolvePort'));
  }
  #values: Required<ExternalParametersOptions>;
  /** Owned CCA settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get cca(): CustomCC<'external'> { return this.#values.cca as CustomCC<'external'>; }
  set cca(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'external','ExternalParameters.cca');
    this.#values={...this.#values,cca:next};
  }
  /** Owned CCB settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccb(): CustomCC<'external'> { return this.#values.ccb as CustomCC<'external'>; }
  set ccb(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'external','ExternalParameters.ccb');
    this.#values={...this.#values,ccb:next};
  }
  /** Owned CCC settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccc(): CustomCC<'external'> { return this.#values.ccc as CustomCC<'external'>; }
  set ccc(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'external','ExternalParameters.ccc');
    this.#values={...this.#values,ccc:next};
  }
  /** Owned CCD settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccd(): CustomCC<'external'> { return this.#values.ccd as CustomCC<'external'>; }
  set ccd(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'external','ExternalParameters.ccd');
    this.#values={...this.#values,ccd:next};
  }
  /** Independently copy complete numeric settings and all four controller entries.
   * @param values - Complete inputs with known input/port codes and valid MIDI authoring values.
   * @throws {@link M8ValidationError} for invalid types, counts, numbers or enum options.
   * @remarks Copy an existing object while retaining unknown stored codes and numeric values.
   */
  constructor(values?: ExternalParametersOptions);
  /** Copy an existing object while retaining unknown stored codes and numeric values. */
  constructor(values: ExternalParameters);
  constructor(values: ExternalParametersOptions | ExternalParameters = {}) {
    assertDomainInput(values, 'ExternalParameters');
    super();
    const copy = values instanceof ExternalParameters;
    const preserve = copy || preservesEnums(values);
    let input = copy ? {...values.#values} : authoringOptions(values, 'ExternalParameters', ['input','port','channel','bank','programChange','cca','ccb','ccc','ccd']);
    if(!preserve) input=completeDefaults(input,canonicalDefaults<Required<ExternalParametersOptions>>('instrument/6.0.1/ext',['parameters']));
    if(!preserve) for(const key of ['cca', 'ccb', 'ccc', 'ccd']) {
      const entry=(input as Record<string,unknown>)[key];
      (input as Record<string,unknown>)[key]=entry instanceof CustomCC ? copyCustomCC(entry,'external',`ExternalParameters.${key}`) : completeDefaults(authoringOptions(entry,'CustomCC',['cc','value']),canonicalDefaults<Required<CustomCCOptions>>('instrument/6.0.1/ext',['parameters',key]));
    }
    const v = validated('ExternalParameters', input) as unknown as Required<ExternalParametersOptions>;
    if (!preserve) {
      requireKnownEnum(atValidationPath('ExternalParameters.input', () => ExternalParameters.resolveInput(v.input)), 'ExternalParameters.input');
      requireKnownEnum(atValidationPath('ExternalParameters.port', () => ExternalParameters.resolvePort(v.port)), 'ExternalParameters.port');
      requireMIDIChannel(v.channel, 'ExternalParameters.channel');
      requireMIDIData(v.bank, 'ExternalParameters.bank', true);
      requireMIDIData(v.programChange, 'ExternalParameters.programChange', true);
    }
    const ownCC = (cc: CustomCCOptions<'external'> | CustomCC<'external'> | CustomCC<'midi_out'>) => new CustomCC((preserve ? preserveEnums({cc:cc.cc, value:cc.value}) : {cc:cc.cc, value:cc.value}) as CustomCCOptions<'external'>, 'external');
    const cca = ownCC(v.cca); const ccb = ownCC(v.ccb);
    const ccc = ownCC(v.ccc); const ccd = ownCC(v.ccd);
    this.#values = {...v, cca, ccb, ccc, ccd};
    externalParameterInstances.add(this);
    exposeAccessors(this, ['cca','ccb','ccc','ccd', 'input','port','channel','bank','programChange']); Object.freeze(this);
    registerDomainInstance(this, ExternalParameters.prototype);
  }
  #set(key: 'input' | 'port' | 'channel' | 'bank' | 'programChange', value: number | null): void {
    const next = {...this.#values, [key]:value}; validateConstructor('ExternalParameters', next); this.#values = next;
  }
  /** Immutable audio-input named value. Assign only a known numeric catalog code (00–08). */
  get input(): EnumValue<typeof catalogs.external_6_0_1_input> { return enumValue(catalogs.external_6_0_1_input, this.#values.input); }
  set input(value: number) { requireKnownEnum(atValidationPath('ExternalParameters.input', () => ExternalParameters.resolveInput(value)), 'ExternalParameters.input'); this.#set('input', value); }
  /** Immutable MIDI-port named value. Assign only a known numeric catalog code (00–03). */
  get port(): EnumValue<typeof catalogs.external_6_0_1_port> { return enumValue(catalogs.external_6_0_1_port, this.#values.port); }
  set port(value: number) { requireKnownEnum(atValidationPath('ExternalParameters.port', () => ExternalParameters.resolvePort(value)), 'ExternalParameters.port'); this.#set('port', value); }
  /** MIDI channel; assignments require an integer 1–16. */
  get channel(): number { return this.#values.channel; }
  set channel(value: number) { requireMIDIChannel(value, 'ExternalParameters.channel'); this.#set('channel', value); }
  /** Bank select; assign an integer 0–127 or null for unset. */
  get bank(): number | null { return this.#values.bank; }
  set bank(value: number | null) { requireMIDIData(value, 'ExternalParameters.bank', true); this.#set('bank', value); }
  /** Program change; assign an integer 0–127 or null for unset. */
  get programChange(): number | null { return this.#values.programChange; }
  set programChange(value: number | null) { requireMIDIData(value, 'ExternalParameters.programChange', true); this.#set('programChange', value); }
  /** Independently copy all settings and owned CCs, preserving unknown stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): ExternalParameters { requireDomainInstance(this, ExternalParameters.prototype, validationAt('ExternalParameters.clone')); return new ExternalParameters(this); }
  /** @internal */
  [cloneDomain](): ExternalParameters { return this.clone(); }
}
/** External instrument with editable common properties and owned components.
 * @category Instruments
 */
export class External extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.external> {
    return resolveEnum(modulationDestinations.external, input, validationAt('External.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'external';
  /** Owned parameters. Assignment installs an independent copy of all controls and CCs,
   * preserving stored unknowns. Invalid assignments are atomic; other components,
   * MIDI mappings and provenance remain unchanged.
   * @throws {@link M8ValidationError} for values other than a ExternalParameters instance.
   */
  get parameters(): ExternalParameters { return externalParameterOwners.get(this)!; }
  set parameters(value: ExternalParameters) {
    if(!externalParameterInstances.has(value)) throw validationError('External.parameters', 'a ExternalParameters instance');
    const next=new ExternalParameters(value);
    externalParameterOwners.set(this,next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Owned filter. Assignment independently copies and validates against this instrument type; same-context unknown codes survive. */
  get filter(): FilterParameters<'external'> { return super.filter as FilterParameters<'external'>; }
  set filter(value: FilterParameters<'sampler'> | FilterParameters<'wavsynth'> | FilterParameters<'macrosynth'> | FilterParameters<'fm_synth'> | FilterParameters<'hypersynth'> | FilterParameters<'external'>) { super.filter=value; }
  /** Owned amplifier. Assignment installs a lossless independent copy, including unknown limiter codes. */
  get amplifier(): AmplifierParameters { return super.amplifier!; }
  set amplifier(value: AmplifierParameters) { super.amplifier=value; }
  /** Owned levels and effects sends. Assignment installs an independent copy of all four levels. */
  get mixer(): MixerParameters { return super.mixer!; }
  set mixer(value: MixerParameters) { super.mixer=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete numeric ExternalOptions with owned components, or an existing External to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: ExternalOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: External, schema?: SchemaOptions);
  constructor(values: ExternalOptions | External = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'External');
    super(); bindSchema(this,'instrument',schema,'External',values instanceof External?values:undefined); initializeInstrument(this, 'external', values instanceof External || preservesEnums(values) ? values : instrumentAuthoringValues('external',values,this.schema));
    registerDomainInstance(this, External.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Constructor overrides for {@link MIDIOut}; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface MIDIOutOptions extends InstrumentOptions {
  /** Numeric options or existing parameters; all ten custom CCs are independently copied. */
  readonly parameters?: MIDIOutParametersOptions | MIDIOutParameters;
}
/** @internal Parsed MIDI Out values, separate from public authoring inputs. */
export type MIDIOutState = Extract<I,{type:'midi_out'}>;
/** Overrides for editable MIDIOut parameters; omitted controls use canonical M8 defaults.
 * @category Instruments
 */
export interface MIDIOutParametersOptions {
  /** Known MIDI-port catalog code when authoring. */
  readonly port?: number;
  /** MIDI channel 1–16 when authoring. */
  readonly channel?: number;
  /** Bank 0–127 or null for unset when authoring. */
  readonly bank?: number | null;
  /** Program 0–127 or null for unset when authoring. */
  readonly programChange?: number | null;
  /** Optional overrides for CCA, copied into an owned object. */
  readonly cca?: CustomCCOptions<'midi_out'>;
  /** Optional overrides for CCB, copied into an owned object. */
  readonly ccb?: CustomCCOptions<'midi_out'>;
  /** Optional overrides for CCC, copied into an owned object. */
  readonly ccc?: CustomCCOptions<'midi_out'>;
  /** Optional overrides for CCD, copied into an owned object. */
  readonly ccd?: CustomCCOptions<'midi_out'>;
  /** Owned CCE settings; copied independently. */
  readonly cce?: CustomCCOptions<'midi_out'>;
  /** Owned CCF settings; copied independently. */
  readonly ccf?: CustomCCOptions<'midi_out'>;
  /** Owned CCG settings; copied independently. */
  readonly ccg?: CustomCCOptions<'midi_out'>;
  /** Owned CCH settings; copied independently. */
  readonly cch?: CustomCCOptions<'midi_out'>;
  /** Owned CCI settings; copied independently. */
  readonly cci?: CustomCCOptions<'midi_out'>;
  /** Owned CCJ settings; copied independently. */
  readonly ccj?: CustomCCOptions<'midi_out'>;
}
const midioutParameterInstances = new WeakSet<object>();
/** Editable MIDIOut MIDI output parameters, with ten owned custom CCs.
 * @category Instruments
 * @remarks Numeric authoring and setters enforce known enum choices and MIDI limits.
 * Reading/copying retains unknown bytes. Editing one field never normalizes unrelated fields.
 */
export class MIDIOutParameters extends DomainObject {
  /** Resolve a port code, canonical ID or exact M8 label without editing.
   * @param input - Integer byte, case-sensitive ID or label.
   * @returns Immutable named value; uses the MIDI Out catalog, including INTERNAL at 03.
   * @throws {@link M8ValidationError} for invalid numbers or unknown/ambiguous names.
   */
  static resolvePort(input: number | string): EnumValue<typeof catalogs.midi_out_6_0_1_port> {
    return resolveEnum(catalogs.midi_out_6_0_1_port, input, validationAt('MIDIOutParameters.resolvePort'));
  }
  #values: Required<MIDIOutParametersOptions>;
  /** Owned CCA settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get cca(): CustomCC<'midi_out'> { return this.#values.cca as CustomCC<'midi_out'>; }
  set cca(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.cca');
    this.#values={...this.#values,cca:next};
  }
  /** Owned CCB settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccb(): CustomCC<'midi_out'> { return this.#values.ccb as CustomCC<'midi_out'>; }
  set ccb(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccb');
    this.#values={...this.#values,ccb:next};
  }
  /** Owned CCC settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccc(): CustomCC<'midi_out'> { return this.#values.ccc as CustomCC<'midi_out'>; }
  set ccc(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccc');
    this.#values={...this.#values,ccc:next};
  }
  /** Owned CCD settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccd(): CustomCC<'midi_out'> { return this.#values.ccd as CustomCC<'midi_out'>; }
  set ccd(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccd');
    this.#values={...this.#values,ccd:next};
  }
  /** Owned CCE settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get cce(): CustomCC<'midi_out'> { return this.#values.cce as CustomCC<'midi_out'>; }
  set cce(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.cce');
    this.#values={...this.#values,cce:next};
  }
  /** Owned CCF settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccf(): CustomCC<'midi_out'> { return this.#values.ccf as CustomCC<'midi_out'>; }
  set ccf(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccf');
    this.#values={...this.#values,ccf:next};
  }
  /** Owned CCG settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccg(): CustomCC<'midi_out'> { return this.#values.ccg as CustomCC<'midi_out'>; }
  set ccg(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccg');
    this.#values={...this.#values,ccg:next};
  }
  /** Owned CCH settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get cch(): CustomCC<'midi_out'> { return this.#values.cch as CustomCC<'midi_out'>; }
  set cch(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.cch');
    this.#values={...this.#values,cch:next};
  }
  /** Owned CCI settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get cci(): CustomCC<'midi_out'> { return this.#values.cci as CustomCC<'midi_out'>; }
  set cci(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.cci');
    this.#values={...this.#values,cci:next};
  }
  /** Owned CCJ settings. Assignment copies independently using the destination
   * controller policy. Same-context copies preserve stored outliers; cross-context
   * copies require valid destination values.
   * @throws {@link M8ValidationError} for invalid or incompatible inputs.
   */
  get ccj(): CustomCC<'midi_out'> { return this.#values.ccj as CustomCC<'midi_out'>; }
  set ccj(value: CustomCC<'external'> | CustomCC<'midi_out'>) {
    const next=copyCustomCC(value,'midi_out','MIDIOutParameters.ccj');
    this.#values={...this.#values,ccj:next};
  }
  /** Independently copy complete numeric settings and all ten controller entries.
   * @param values - Complete inputs with known port codes and valid MIDI authoring values.
   * @throws {@link M8ValidationError} for invalid types, counts, numbers or enum options.
   * @remarks Copy an existing object while retaining unknown stored codes and numeric values.
   */
  constructor(values?: MIDIOutParametersOptions);
  /** Copy an existing object while retaining unknown stored codes and numeric values. */
  constructor(values: MIDIOutParameters);
  constructor(values: MIDIOutParametersOptions | MIDIOutParameters = {}) {
    assertDomainInput(values, 'MIDIOutParameters');
    super();
    const copy = values instanceof MIDIOutParameters;
    const preserve = copy || preservesEnums(values);
    let input = copy ? {...values.#values} : authoringOptions(values, 'MIDIOutParameters', ['port','channel','bank','programChange','cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj']);
    if(!preserve) input=completeDefaults(input,canonicalDefaults<Required<MIDIOutParametersOptions>>('instrument/6.0.1/mid',['parameters']));
    if(!preserve) for(const key of ['cca', 'ccb', 'ccc', 'ccd', 'cce', 'ccf', 'ccg', 'cch', 'cci', 'ccj']) {
      const entry=(input as Record<string,unknown>)[key];
      (input as Record<string,unknown>)[key]=entry instanceof CustomCC ? copyCustomCC(entry,'midi_out',`MIDIOutParameters.${key}`) : completeDefaults(authoringOptions(entry,'CustomCC',['cc','value']),canonicalDefaults<Required<CustomCCOptions>>('instrument/6.0.1/mid',['parameters',key]));
    }
    const v = validated('MIDIOutParameters', input) as unknown as Required<MIDIOutParametersOptions>;
    if (!preserve) {
      requireKnownEnum(atValidationPath('MIDIOutParameters.port', () => MIDIOutParameters.resolvePort(v.port)), 'MIDIOutParameters.port');
      requireMIDIChannel(v.channel, 'MIDIOutParameters.channel');
      requireMIDIData(v.bank, 'MIDIOutParameters.bank', true);
      requireMIDIData(v.programChange, 'MIDIOutParameters.programChange', true);
    }
    const ownCC = (cc: CustomCCOptions<'midi_out'>) => new CustomCC(preserve ? preserveEnums({cc:cc.cc, value:cc.value}) : {cc:cc.cc, value:cc.value}, 'midi_out');
    const cca = ownCC(v.cca); const ccb = ownCC(v.ccb);
    const ccc = ownCC(v.ccc); const ccd = ownCC(v.ccd);
    const cce = ownCC(v.cce);
    const ccf = ownCC(v.ccf);
    const ccg = ownCC(v.ccg);
    const cch = ownCC(v.cch);
    const cci = ownCC(v.cci);
    const ccj = ownCC(v.ccj);
    this.#values = {...v, cca, ccb, ccc, ccd, cce, ccf, ccg, cch, cci, ccj};
    midioutParameterInstances.add(this);
    exposeAccessors(this, ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj', 'port','channel','bank','programChange']); Object.freeze(this);
    transferParameterEncoding(values,this);
    registerDomainInstance(this, MIDIOutParameters.prototype);
  }
  #set(key: 'port' | 'channel' | 'bank' | 'programChange', value: number | null): void {
    const next = {...this.#values, [key]:value}; validateConstructor('MIDIOutParameters', next); this.#values = next;
  }
  /** Immutable MIDI-port named value. Assign only a known numeric catalog code (00–03). */
  get port(): EnumValue<typeof catalogs.midi_out_6_0_1_port> { return enumValue(catalogs.midi_out_6_0_1_port, this.#values.port); }
  set port(value: number) { requireKnownEnum(atValidationPath('MIDIOutParameters.port', () => MIDIOutParameters.resolvePort(value)), 'MIDIOutParameters.port'); this.#set('port', value); }
  /** MIDI channel; assignments require an integer 1–16. */
  get channel(): number { return this.#values.channel; }
  set channel(value: number) { requireMIDIChannel(value, 'MIDIOutParameters.channel'); this.#set('channel', value); }
  /** Bank select; assign an integer 0–127 or null for unset. */
  get bank(): number | null { return this.#values.bank; }
  set bank(value: number | null) { requireMIDIData(value, 'MIDIOutParameters.bank', true); this.#set('bank', value); }
  /** Program change; assign an integer 0–127 or null for unset. */
  get programChange(): number | null { return this.#values.programChange; }
  set programChange(value: number | null) { requireMIDIData(value, 'MIDIOutParameters.programChange', true); this.#set('programChange', value); }
  /** Independently copy all settings and owned CCs, preserving unknown stored values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): MIDIOutParameters { requireDomainInstance(this, MIDIOutParameters.prototype, validationAt('MIDIOutParameters.clone')); return new MIDIOutParameters(this); }
  /** @internal */
  [cloneDomain](): MIDIOutParameters { return this.clone(); }
}
/** MIDIOut instrument with editable common properties and owned components.
 * @category Instruments
 */
export class MIDIOut extends Instrument {
  /** Resolve a modulation destination using this instrument type's fixed catalog.
   * @param input - Stored nibble (0–15), canonical ID or exact M8 label.
   * @returns An immutable named destination; unknown numeric codes remain unlabeled.
   * @throws {@link M8ValidationError} for invalid numbers, unknown names or ambiguous labels.
   */
  static resolveDestination(input: number | string): EnumValue<typeof modulationDestinations.midi_out> {
    return resolveEnum(modulationDestinations.midi_out, input, validationAt('MIDIOut.resolveDestination'), 15);
  }
  /** Fixed instrument discriminator. */
  declare readonly type: 'midi_out';
  /** MIDI Out has no audio filter; read-only. */
  get filter(): null { return null; }
  /** MIDI Out has no audio amplifier; read-only. */
  get amplifier(): null { return null; }
  /** MIDI Out has no audio mixer; read-only. */
  get mixer(): null { return null; }
  /** Owned parameters. Assignment installs an independent copy of all controls and CCs,
   * preserving stored unknowns. Invalid assignments are atomic; other components,
   * MIDI mappings and provenance remain unchanged.
   * @throws {@link M8ValidationError} for values other than a MIDIOutParameters instance.
   */
  get parameters(): MIDIOutParameters { return midioutParameterOwners.get(this)!; }
  set parameters(value: MIDIOutParameters) {
    if(!midioutParameterInstances.has(value)) throw validationError('MIDIOut.parameters', 'a MIDIOutParameters instance');
    const next=new MIDIOutParameters(value);
    midioutParameterOwners.set(this,next);
  }
  /** Four fixed slots. Replace a slot through setModulator; edit its controls directly. */
  get modulators(): ModulatorSlots { return instrumentSlots.get(this)! as unknown as ModulatorSlots; }
  /** Owned table. Assignment installs a lossless independent copy with this instrument's FX context. */
  get table(): Table { return super.table!; }
  set table(value: Table) { super.table=value; }
  /** Complete omitted inputs from M8 defaults or copy existing state independently.
   * @param values - Complete numeric MIDIOutOptions without audio components, or an existing MIDIOut to copy losslessly.
   * @throws {@link M8ValidationError} for invalid values or shapes.
   * @remarks Copy an existing instrument; use clone() to retain source metadata.
   */
  constructor(values: MIDIOutOptions | undefined, schema: SchemaOptions);
  /** Copy an existing instrument; use clone() to retain source metadata. */
  constructor(values: MIDIOut, schema?: SchemaOptions);
  constructor(values: MIDIOutOptions | MIDIOut = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'MIDIOut');
    super(); bindSchema(this,'instrument',schema,'MIDIOut',values instanceof MIDIOut?values:undefined); initializeInstrument(this, 'midi_out', values instanceof MIDIOut || preservesEnums(values) ? values : instrumentAuthoringValues('midi_out',values,this.schema));
    registerDomainInstance(this, MIDIOut.prototype);
  }
  /** Instrument name. Null represents an uninterpreted original name. Assign ASCII text to edit. */
  get name(): string | null { return super.name; }
  set name(value: string) { super.name = value; }
  /** Follow transpose; assign a boolean. Unknown original codes survive reading and cloning. */
  get transpose(): Exclude<Instrument['transpose'], null> { return super.transpose as Exclude<Instrument['transpose'], null>; }
  set transpose(value: boolean) { super.transpose = value; }
  /** Stored table tick byte; assignments validate before changing state. */
  get tableTick(): number { return super.tableTick!; }
  set tableTick(value: number) { super.tableTick = value; }
  /** Song instrument-EQ bank reference. Assign 0–127 or null for unset. Reads and copies preserve unknown stored codes as numbers. */
  get eqIndex(): Instrument['eqIndex'] { return super.eqIndex; }
  set eqIndex(value: number | null) { super.eqIndex = value; }
}
/** Union of supported public domain variants. @category Instruments */
export type AnyInstrument = None | Sampler | Wavsynth | Macrosynth | FMSynth | Hypersynth | External | MIDIOut;
export function instrumentFromValues(value: I, source?: InstrumentMetadata): AnyInstrument {
  const snapshot=source === undefined ? undefined : recordMetadata(source);
  const schema=value instanceof Instrument ? {schemaVersion:value.schema.version} : {schemaVersion:snapshot?.schemaVersion!};
  const result = constructInstrument(preserveEnums(transferInstrumentEncoding(value,{...value})), schema);
  if (snapshot !== undefined) instrumentMetadata.set(result, snapshot);
  return result;
}
function constructInstrument(value: I, schema: SchemaOptions): AnyInstrument {
  return (() => {
    switch (value.type) {
      case 'none': return new None(value as unknown as NoneOptions, schema);
      case 'sampler': return new Sampler(value as unknown as SamplerOptions, schema);
      case 'wavsynth': return new Wavsynth(value as unknown as WavsynthOptions, schema);
      case 'macrosynth': return new Macrosynth(value as unknown as MacrosynthOptions, schema);
      case 'fm_synth': return new FMSynth(value as unknown as FMSynthOptions, schema);
      case 'hypersynth': return new Hypersynth(value as unknown as HypersynthOptions, schema);
      case 'external': return new External(value as unknown as ExternalOptions, schema);
      case 'midi_out': return new MIDIOut(value as unknown as MIDIOutOptions, schema);
    }
  })();
}
/** Live-mode cue quantization: follow chain length or wait a number of steps.
 * @category Songs
 */
export type LiveQuantize = {readonly mode: 'chain_length'} | {readonly mode: 'steps'; readonly steps: number};
/** @internal Complete numeric storage state for song-wide settings. */
export interface SongSettingsValues {
  readonly name: string | null;
  readonly tempo: number;
  readonly transpose: number;
  readonly groove: number;
  readonly scaleIndex: number;
  readonly key: number;
  readonly liveQuantize: LiveQuantize;
}
/** @internal Small validation boundary for editable settings, without scanning the Song banks. */
export class SongSettings extends DomainObject {
  constructor(values: SongSettingsValues) {
    assertDomainInput(values, 'SongSettings'); super(); validateStorageConstructor('SongSettings', values);     registerDomainInstance(this, SongSettings.prototype);
  }
}
// Explicit Song-bank inputs for the constructors whose shared fields are reviewed.
type OtherInstrumentInputs = (NoneOptions & {readonly type:'none'}) | (SamplerOptions & {readonly type:'sampler'}) | (WavsynthOptions & {readonly type:'wavsynth'}) | (MacrosynthOptions & {readonly type:'macrosynth'}) | (FMSynthOptions & {readonly type:'fm_synth'}) | (ExternalOptions & {readonly type:'external'}) | (MIDIOutOptions & {readonly type:'midi_out'}) | (HypersynthOptions & {readonly type:'hypersynth'});
/** Song constructor overrides. Omitted settings and banks use canonical M8 defaults for the selected schema.
 * @category Songs
 * @remarks key is a numeric catalog code; use Song.resolveKey to select by label.
 */
export interface SongOptions {
  /** Stored directory, default /Songs/. ASCII without embedded nulls, up to 127 bytes;
   * an empty string is allowed. Does not select a filesystem write destination. */
  readonly directory?: string;
  /** Song name. Author new ASCII text; null is reserved for uninterpreted stored names. */
  readonly name?: string | null;
  /** Tempo in BPM; authoring accepts 1–999. */
  readonly tempo?: number;
  /** Stored transpose byte, 0–255. */
  readonly transpose?: number;
  /** Selected groove index, 0–31 when authoring. */
  readonly groove?: number;
  /** Selected Scale slot, 0–15. */
  readonly scaleIndex?: number;
  /** Known chromatic key code, 0–11 when authoring. */
  readonly key?: number;
  /** Live-mode cue quantization, copied into an immutable choice. */
  readonly liveQuantize?: LiveQuantize;
  /** Complete MIDI settings. */
  readonly midiSettings?: MIDISettingsOptions | MIDISettings;
  /** Mixer settings including the global Mixer EQ. */
  readonly mixer?: MixerOptions | Mixer;
  /** Effects settings including their three global EQs. */
  readonly effects?: EffectsOptions | Effects;
  /** Exactly 128 EQ instances or EQOptions objects, copied independently.
   * @remarks Plain options validate numeric band type/mode and authoring limits.
   * Existing EQ instances preserve stored outliers; storage/display fields are internal.
   */
  readonly eqs?: readonly (EQ | Partial<EQOptions>)[];
  /** Exactly 128 instrument entries, copied independently. */
  readonly instruments?: readonly (OtherInstrumentInputs | AnyInstrument)[];
  /** Exactly 16 Scale instances or ScaleOptions objects, each copied independently.
   * @remarks Options use Scale's defaults. Stored masks, tuning offsets and display fields are not authoring inputs.
   */
  readonly scales?: readonly (Scale | ScaleOptions)[];
  /** Exactly 256 Song tables. */
  readonly tables?: readonly TableOptions[];
  /** Exactly 255 phrases. */
  readonly phrases?: readonly (PhraseOptions | Phrase)[];
  /** Exactly 255 chains. */
  readonly chains?: readonly (ChainOptions | Chain)[];
  /** Exactly 32 grooves. */
  readonly grooves?: readonly (GrooveOptions | Groove)[];
  /** Exactly 256 SongRow instances or SongRowOptions inputs, copied independently. */
  readonly rows?: readonly (SongRow | SongRowOptions)[];
  /** Fixed MIDI mapping slots, including null unused entries. */
  readonly midiMappings?: readonly (MIDIMappingOptions | MIDIMapping | null)[];
}

/** @internal Complete parsed Song state, separate from public Scale and SongRow authoring inputs. */
export interface SongState extends Omit<Required<SongOptions>, 'tables' | 'scales' | 'rows' | 'eqs' | 'grooves' | 'mixer' | 'effects' | 'midiSettings' | 'midiMappings' | 'instruments' | 'phrases' | 'chains'> {
  readonly tables: readonly TableState[];
  readonly phrases: readonly PhraseState[];
  readonly chains: readonly ChainState[];
  readonly instruments: readonly (I | AnyInstrument)[];
  readonly midiMappings: readonly (MIDIMappingState|null)[];
  readonly midiSettings: MIDISettingsState;
  readonly mixer: MixerState;
  readonly effects: EffectsState;
  readonly grooves: readonly (GrooveState | Groove)[];
  readonly eqs: S['eqs']['instrument'];
  readonly scales: S['scales'];
  readonly rows: S['rows'];
}
function songTableInputs(values: readonly (TableOptions | Table)[]): readonly Table[] {
  if (!Array.isArray(values) || values.length !== collectionSizes.Song.tables)
    throw validationError('Song.tables', 'exactly 256 Tables or TableOptions');
  return Array.from(values,(value,index)=>{
    try { if(value === undefined || !Object.prototype.hasOwnProperty.call(values,index)) throw validationError('Table','a present Table or TableOptions'); return new Table(value); }
    catch(error) { if(error instanceof M8ValidationError) throw rebaseValidationError(error, `Song.tables[${index}]`); throw error; }
  });
}
function songEQInputs(values: unknown): readonly EQ[] {
  if (!Array.isArray(values) || values.length !== collectionSizes.Song.eqs)
    throw validationError('Song.eqs', `exactly ${collectionSizes.Song.eqs} EQ instances or EQOptions objects`);
  return Array.from(values, (value, index) => {
    try { if(value===undefined)throw validationError('EQ','a present EQ or EQ options'); return ownedDefaultEQ(value,'instrument'); }
    catch (error) {
      if (error instanceof M8ValidationError)
        throw rebaseValidationError(error, `Song.eqs[${index}]`);
      throw error;
    }
  });
}
function songChainInputs(values: unknown): readonly Chain[] {
  if(!Array.isArray(values)||values.length!==collectionSizes.Song.chains)
    throw validationError('Song.chains',`exactly ${collectionSizes.Song.chains} chains`);
  return Array.from(values,(value,index)=>{
    try{if(value===undefined || !Object.prototype.hasOwnProperty.call(values,index)) throw validationError('Chain','a present Chain or ChainOptions');return new Chain(value);}
    catch(e){if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Song.chains[${index}]`);throw e;}
  });
}
function songPhraseInputs(values: unknown): readonly Phrase[] {
  if(!Array.isArray(values)||values.length!==collectionSizes.Song.phrases)
    throw validationError('Song.phrases',`exactly ${collectionSizes.Song.phrases} phrases`);
  return Array.from(values,(value,index)=>{
    try{if(value===undefined || !Object.prototype.hasOwnProperty.call(values,index)) throw validationError('Phrase','a present Phrase or PhraseOptions');return new Phrase(value);}
    catch(e){if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Song.phrases[${index}]`);throw e;}
  });
}
function songInstrumentInputs(values: unknown, schema: SchemaContext): unknown {
  if(!Array.isArray(values))return values;
  return values.map((value,index)=>{
    if(value instanceof Instrument) { requireSchema(value,schema,'instrument',`Song.instruments[${index}]`); return value; }
    if( !value || typeof value!=='object' || !['none','sampler','wavsynth','macrosynth','fm_synth','external','midi_out','hypersynth'].includes(value.type))return value;
    try {const type=value.type;const options: any=Object.fromEntries(Reflect.ownKeys(value).filter(k=>k!=='type').map(k=>[k,value[k]]));return type==='none'?markEmptySongName(new None(options,childSchema(schema,'instrument'))):type==='sampler'?new Sampler(options,childSchema(schema,'instrument')):type==='wavsynth'?new Wavsynth(options,childSchema(schema,'instrument')):type==='macrosynth'?new Macrosynth(options,childSchema(schema,'instrument')):type==='fm_synth'?new FMSynth(options,childSchema(schema,'instrument')):type==='external'?new External(options,childSchema(schema,'instrument')):type==='midi_out'?new MIDIOut(options,childSchema(schema,'instrument')):new Hypersynth(options,childSchema(schema,'instrument'));}
    catch(e){if(e instanceof M8ValidationError)throw rebaseValidationError(e, `Song.instruments[${index}]`);throw e;}
  });
}
function songGrooveInputs(values: unknown): readonly Groove[] {
  if (!Array.isArray(values) || values.length !== collectionSizes.Song.grooves)
    throw validationError('Song.grooves', 'exactly 32 Groove instances or GrooveOptions objects');
  return Array.from(values, (value,index)=>{
    try { if(value===undefined || !Object.prototype.hasOwnProperty.call(values,index)) throw validationError('Groove','a present Groove or GrooveOptions');return new Groove(value); }
    catch(error) { if(error instanceof M8ValidationError) throw rebaseValidationError(error, `Song.grooves[${index}]`); throw error; }
  });
}
function songRowInputs(values: unknown, schema: SchemaContext): readonly SongRowState[] {
  if (!Array.isArray(values) || values.length !== collectionSizes.Song.rows)
    throw validationError('Song.rows', `exactly ${collectionSizes.Song.rows} SongRow instances or SongRowOptions objects`);
  return Array.from(values, (entry, index) => {
    try { if(entry===undefined)throw validationError('SongRow','a present SongRow or SongRowOptions'); if(entry instanceof SongRow)requireSchema(entry,schema,'songRow',`Song.rows[${index}]`); return songRowStateOf(new SongRow(entry,childSchema(schema,'songRow'))); }
    catch (error) {
      if (error instanceof M8ValidationError) throw rebaseValidationError(error, `Song.rows[${index}]`);
      throw error;
    }
  });
}
function songScaleInputs(values: unknown, schema: SchemaContext): readonly ScaleState[] {
  if (!Array.isArray(values) || values.length !== collectionSizes.Song.scales)
    throw validationError('Song.scales', `exactly ${collectionSizes.Song.scales} Scale instances or ScaleOptions objects`);
  return Array.from(values, (entry, index) => {
    const path = `Song.scales[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry))
      throw validationError(path, 'a present Scale instance or ScaleOptions object');
    try { if(entry instanceof Scale)requireSchema(entry,schema,'scale',path); return scaleStateOf(new Scale(entry,childSchema(schema,'scale'))); }
    catch (error) {
      if (error instanceof M8ValidationError) throw rebaseValidationError(error, `${path}`);
      throw error;
    }
  });
}

function songSettingInput(values: SongSettingsValues): SongSettingsValues {
  return {name:values.name,tempo:values.tempo,transpose:values.transpose,groove:values.groove,
    scaleIndex:values.scaleIndex,key:values.key,liveQuantize:values.liveQuantize};
}
function validateSongSettings(values: SongSettingsValues): void {
  try { validateStorageConstructor('SongSettings',values); }
  catch(error) {
    if (error instanceof M8ValidationError) throw rebaseValidationError(error, 'Song');
    throw error;
  }
}
function validateSongAuthoring(values: SongSettingsValues): void {
  if (typeof values.name !== 'string') throw validationError('Song.name', 'an ASCII name string');
  if (values.tempo < 1 || values.tempo > 999) throw validationError('Song.tempo', 'a finite BPM value from 1 through 999');
  if (values.groove >= collectionSizes.Song.grooves)
    throw validationError('Song.groove', `a groove index from 0 through ${collectionSizes.Song.grooves-1}`);
  requireKnownEnum(atValidationPath('Song.key', () => Song.resolveKey(values.key)), 'Song.key');
}
function validateSongDirectory(value:unknown,schema:SchemaContext):asserts value is string {
  const size=songDirectories[schema.version as keyof typeof songDirectories].size;
  if(typeof value!=='string'||value.length>=size||/[^\x01-\x7f]/.test(value))
    throw validationError('Song.directory',`ASCII text without nulls, at most ${size-1} bytes; an empty string is allowed`);
}
const songRowSlots = new WeakMap<Song, FixedTuple<SongRow, typeof collectionSizes.Song.rows>>();
const songPhraseSlots = new WeakMap<Song, FixedTuple<Phrase, typeof collectionSizes.Song.phrases>>();
const songChainSlots = new WeakMap<Song, FixedTuple<Chain, typeof collectionSizes.Song.chains>>();
const songEQSlots = new WeakMap<Song, FixedTuple<EQ, typeof collectionSizes.Song.eqs>>();
const songGrooveSlots = new WeakMap<Song, FixedTuple<Groove, typeof collectionSizes.Song.grooves>>();
const songScaleSlots = new WeakMap<Song, FixedTuple<Scale, typeof collectionSizes.Song.scales>>();
const songInstrumentSlots = new WeakMap<Song, FixedTuple<AnyInstrument, typeof collectionSizes.Song.instruments>>();
const songTableSlots = new WeakMap<Song, FixedTuple<Table, typeof collectionSizes.Song.tables>>();
/** A Song with validated settings and fixed independently owned banks.
 * @category Songs
 * @remarks Editing does not perform playback or serialization. Original source bytes remain metadata.
 */
export class Song extends DomainObject {
  /** Immutable schema context governing this object's layout and capabilities; distinct from source metadata. */
  get schema(): SchemaContext { return schemaOf(this); }
  #settings: SongSettingsValues;
  #directory: string;
  /** Stored Song directory. New Songs default to /Songs/; empty is permitted.
   * @remarks Assignment preserves spelling, including trailing slashes. It does not
   * move files or select a filesystem output path. Unchanged loaded encodings,
   * including trailing bytes, remain private through copies and clones.
   * @throws M8ValidationError for non-strings, non-ASCII, embedded nulls or text
   * exceeding the schema directory capacity minus its terminator (127 bytes).
   */
  get directory(): string { return this.#directory; }
  set directory(value:string) { validateSongDirectory(value,this.schema);this.#directory=value; }
  /** Original file provenance; source bytes are defensive copies, not serialized edits. */
  declare readonly metadata: FileMetadata<'song'>;
  #midiSettings: MIDISettings;
  /** Owned MIDI settings. Assign a MIDISettings instance to install an independent
   * copy of sync, recording, input tracks and channel settings. Stored outliers
   * survive copying. Invalid input leaves the current settings unchanged.
   * Prior references remain detached. MIDI mappings, referenced instruments,
   * other Song resources and source metadata are unchanged.
   */
  get midiSettings(): MIDISettings { return this.#midiSettings; }
  set midiSettings(value: MIDISettings) {
    if(!(value instanceof MIDISettings) || !midiSettingsInstances.has(value))
      throw validationError('Song.midiSettings','a MIDISettings instance; construct options with new MIDISettings first');
    this.#midiSettings=new MIDISettings(value);
  }
  #mixer: Mixer;
  /** Owned Mixer including tracks, inputs, sends, processing and global EQ.
   * Assign a Mixer instance to install an independent, lossless copy. Stored
   * outliers and hidden sends are preserved. Plain options require new Mixer(...).
   * Invalid input leaves the installed Mixer unchanged; prior references remain
   * detached. Other Song resources, MIDI mappings and source metadata are unchanged.
   */
  get mixer(): Mixer { return this.#mixer; }
  set mixer(value: Mixer) {
    if(!(value instanceof Mixer) || !mixerInstances.has(value))
      throw validationError('Song.mixer','a Mixer instance; construct options with new Mixer first');
    this.#mixer=new Mixer(value);
  }
  #effects: Effects;
  /** Owned Effects and their three global EQs. Assign an Effects instance to
   * install an independent, lossless copy. ModFX schema context must match the
   * currently installed Effects, including for Songs without source metadata.
   * Invalid input or incompatible context leaves the Song unchanged. Prior
   * references remain detached; other resources and source metadata are unchanged.
   * Construct plain options with new Effects(...) before assignment.
   */
  get effects(): Effects { return this.#effects; }
  set effects(value: Effects) {
    if(!(value instanceof Effects) || !effectsVersions.has(value))
      throw validationError('Song.effects','an Effects instance; construct options with new Effects first');
    requireSchema(value,this.schema,'effects','Song.effects');
    this.#effects=new Effects(value);
  }
  /** Exactly 128 instrument EQ banks. The reference is read-only. */
  declare readonly eqs: FixedTuple<EQ, typeof collectionSizes.Song.eqs>;
  /** Exactly 128 instrument entries, copied independently. The reference is read-only. */
  declare readonly instruments: FixedTuple<AnyInstrument, typeof collectionSizes.Song.instruments>;
  /** Exactly 16 Scale definitions, copied independently. The reference is read-only. */
  declare readonly scales: FixedTuple<Scale, typeof collectionSizes.Song.scales>;
  /** Exactly 256 Song tables. The reference is read-only. */
  declare readonly tables: FixedTuple<Table, typeof collectionSizes.Song.tables>;
  /** Exactly 255 phrases. The reference is read-only. */
  declare readonly phrases: FixedTuple<Phrase, typeof collectionSizes.Song.phrases>;
  /** Exactly 255 chains. The reference is read-only. */
  declare readonly chains: FixedTuple<Chain, typeof collectionSizes.Song.chains>;
  /** Exactly 32 grooves. The reference is read-only. */
  declare readonly grooves: FixedTuple<Groove, typeof collectionSizes.Song.grooves>;
  /** Exactly 256 Song rows, each with eight tracks. The reference is read-only. */
  declare readonly rows: FixedTuple<SongRow, typeof collectionSizes.Song.rows>;
  /** Fixed MIDI mapping slots, including null unused entries. The reference is read-only. */
  declare readonly midiMappings: FixedTuple<(MIDIMapping | null), typeof collectionSizes.Song.midiMappings>;
  /** Resolve a parameter by numeric code, canonical ID or exact M8 label in this Song.
   * Unknown numeric codes remain unlabeled; construction rejects them. No instrument type hint is accepted.
   */
  resolveMIDIMappingParameter(group: number,index: number,input: number|string): EnumValue {
    mappingByte(group,validationAt('Song.resolveMIDIMappingParameter', 'group'));mappingByte(index,validationAt('Song.resolveMIDIMappingParameter', 'index'));
    return resolveEnum(midiParameterCatalog(group,index,this.instruments),input,validationAt('Song.resolveMIDIMappingParameter'));
  }
  /** Atomically install a validated mapping at slot 0–127, copying all inputs.
   * Existing mappings are revalidated against this Song, never their previous owner.
   * Duplicate destinations are rejected rather than silently moving another mapping.
   */
  setMIDIMapping(index: number, options: MIDIMappingOptions | MIDIMapping): MIDIMapping {
    mappingSlot(index, 'Song.setMIDIMapping');
    const v=options instanceof MIDIMapping?{...mappingInputs.get(options)!}:options;
    const next=atValidationPath(validationAt('Song','midiMappings',index), () => new MIDIMapping(v,this));
    const d=mappingInputs.get(next)!.destination;
    if(this.midiMappings.some((m,i)=>i!==index && m && sameMappingDestination(mappingInputs.get(m)!.destination,d)))
      throw validationError('Song.midiMappings.destination','a destination not assigned to another mapping; clear that slot first');
    const slots=[...this.midiMappings];slots[index]=next;songMappingSlots.set(this,updateCollection(this.midiMappings,slots));return next;
  }
  /** Replace one Scale slot with an independent, lossless copy.
   * @param index Zero-based Scale slot 0–15 (M8 00–0F).
   * @param scale A Scale instance, including one read from a standalone file or another Song.
   * @returns The installed copy; the supplied Scale and its intervals are never shared.
   * @remarks Preserves stored outliers, unknown mask bits, tuning precision and
   * Scale source provenance. The selected slot and Song key stay unchanged;
   * replacing the selected slot immediately updates song.scale and note display.
   * The fixed bank retains its identity and reflects replacements.
   * Other slots and Song resources are unchanged. Source bytes remain original input.
   * @throws {@link M8ValidationError} for an invalid index or non-Scale input;
   * rejection leaves the bank unchanged. Construct ScaleOptions with new Scale first.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setScale(index: number, scale: Scale): Scale {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.scales)
      throw validationError(validationAt('Song.setScale', 'index'), 'an integer from 0 through 15');
    if (!(scale instanceof Scale)) throw validationError(`Song.scales[${index}]`, 'a Scale instance');
    const next = atValidationPath(`Song.scales[${index}]`, () => Scale.prototype.clone.call(scale));
    requireSchema(next,this.schema,'scale',`Song.scales[${index}]`);
    const slots = [...this.scales]; slots[index] = next;
    songScaleSlots.set(this, updateCollection(this.scales, slots) as typeof this.scales);
    return next;
  }
  /** Replace one Groove slot with an independent, lossless copy.
   * @param index Zero-based Groove slot 0–31 (M8 00–1F).
   * @param groove A Groove instance. Construct options with new Groove first.
   * @returns The installed copy, with independent step and swing collections.
   * @remarks Retains all sixteen TIC values, including zero, unset and values
   * after unset, and the original PPQ selector even when unknown. No PPQ
   * conversion is performed. Swing remains derived from the copied steps.
   * Song groove selection and all other resources remain unchanged. The bank
   * is stable; retained references reflect replacements. Original source
   * bytes remain provenance, not a serialization of edits.
   * @throws {@link M8ValidationError} for an invalid index or non-Groove input;
   * rejection leaves the bank unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setGroove(index: number, groove: Groove): Groove {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.grooves)
      throw validationError(validationAt('Song.setGroove', 'index'), 'an integer from 0 through 31');
    if (!(groove instanceof Groove)) throw validationError(`Song.grooves[${index}]`, 'a Groove instance');
    const next = atValidationPath(`Song.grooves[${index}]`, () => Groove.prototype.clone.call(groove));
    const slots = [...this.grooves]; slots[index] = next;
    songGrooveSlots.set(this, updateCollection(this.grooves, slots) as typeof this.grooves);
    return next;
  }
  /** Replace one instrument EQ slot with an independent, lossless copy.
   * @param index Zero-based instrument EQ slot 0–127 (M8 00–7F).
   * @param eq An EQ instance. Construct options with new EQ first.
   * @returns The installed copy with three independently owned bands.
   * @remarks Preserves unknown type/mode codes and stored frequency, gain and Q
   * outliers. Instrument EQ references and MIDI mappings stay unchanged, as do
   * the four global EQs and other Song resources. The 128-slot bank is a fixed
   * collection; retained references reflect replacements. Original source bytes remain
   * provenance, not a serialization of edits.
   * @throws {@link M8ValidationError} for an invalid index or non-EQ input;
   * rejection leaves the bank unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setEQ(index: number, eq: EQ): EQ {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.eqs)
      throw validationError(validationAt('Song.setEQ', 'index'), 'an integer from 0 through 127');
    if (!(eq instanceof EQ)) throw validationError(`Song.eqs[${index}]`, 'an EQ instance');
    const next = atValidationPath(`Song.eqs[${index}]`, () => EQ.prototype.clone.call(eq));
    const slots = [...this.eqs]; slots[index] = next;
    songEQSlots.set(this, updateCollection(this.eqs, slots) as typeof this.eqs);
    return next;
  }
  /** Replace one Chain slot with an independent, lossless copy.
   * @param index Zero-based Chain slot 0–254 (M8 00–FE).
   * @param chain A Chain instance. Construct options with new Chain first.
   * @returns The installed copy, with sixteen independently owned rows.
   * @remarks Preserves every stored phrase reference and transpose byte, including
   * unset references and rows after unset. Song-row chain references, Phrase
   * definitions and other resources remain unchanged. The bank is a fixed
   * collection; retained references reflect replacements. Original source bytes remain
   * provenance, not a serialization of edits.
   * @throws {@link M8ValidationError} for an invalid index or non-Chain input;
   * rejection leaves the bank unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setChain(index: number, chain: Chain): Chain {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.chains)
      throw validationError(validationAt('Song.setChain', 'index'), 'an integer from 0 through 254');
    if (!(chain instanceof Chain)) throw validationError(`Song.chains[${index}]`, 'a Chain instance');
    const next = atValidationPath(`Song.chains[${index}]`, () => Chain.prototype.clone.call(chain));
    const slots = [...this.chains]; slots[index] = next;
    songChainSlots.set(this, updateCollection(this.chains, slots) as typeof this.chains);
    return next;
  }
  /** Replace one Phrase slot with an independent, lossless copy.
   * @param index Zero-based Phrase slot 0–254 (M8 00–FE).
   * @param phrase A Phrase instance. Construct options with new Phrase first.
   * @returns The installed copy, with independent rows and FX.
   * @remarks Stored values are preserved, including unknown note codes, outlying
   * instrument/volume values and unresolved FX. FX resolution uses this Song's
   * instruments, never the source bank; references are not remapped or imported.
   * Chain references and other resources stay unchanged. The bank is a fixed
   * collection; retained references reflect replacements. Original bytes remain provenance.
   * @throws {@link M8ValidationError} for an invalid index or non-Phrase input;
   * rejection leaves the bank unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setPhrase(index: number, phrase: Phrase): Phrase {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.phrases)
      throw validationError(validationAt('Song.setPhrase', 'index'), 'an integer from 0 through 254');
    if (!(phrase instanceof Phrase)) throw validationError(`Song.phrases[${index}]`, 'a Phrase instance');
    const next = atValidationPath(`Song.phrases[${index}]`, () => new Phrase(phrase, this.instruments));
    const slots = [...this.phrases]; slots[index] = next;
    songPhraseSlots.set(this, updateCollection(this.phrases, slots) as typeof this.phrases);
    return next;
  }
  /** Replace one Song Table slot with an independent, lossless copy.
   * @param index Zero-based Table slot 0–255 (M8 00–FF).
   * @param table A Table instance. Construct options with new Table first.
   * @returns The installed copy with independent rows/FX and the destination active instrument, if any.
   * @remarks Preserves stored transpose, volume and FX bytes. Slots 00–7F share the
   * installed Table with their active instrument, which supplies default FX context.
   * Other slots require explicit instrument context. The source owner is not retained.
   * References and other Song resources stay unchanged. Retained table collections reflect replacements. Original source bytes remain provenance, not serialized edits.
   * @throws {@link M8ValidationError} for an invalid index or non-Table input;
   * rejection leaves the bank unchanged.
   * Nested validation failures retain their original error as cause;
   * other caller exceptions propagate unchanged.
   */
  setTable(index: number, table: Table): Table {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.tables)
      throw validationError(validationAt('Song.setTable', 'index'), 'an integer from 0 through 255');
    if (!(table instanceof Table)) throw validationError(`Song.tables[${index}]`, 'a Table instance');
    const instrument=this.instruments[index];
    const owner=instrument && instrument.type!=='none'?instrument:undefined;
    const next = atValidationPath(`Song.tables[${index}]`, () => new Table(table,owner));
    const slots = [...this.tables]; slots[index] = next;
    songTableSlots.set(this, updateCollection(this.tables, slots) as typeof this.tables);
    if(owner) instrumentTables.set(owner,next);
    return next;
  }
  /** Replace one Song row with an independent, lossless copy.
   * @param index Zero-based Song row 0–255 (M8 00–FF).
   * @param row A SongRow instance with the same row-color support as the destination row.
   * @returns The installed copy with eight independently owned tracks.
   * @remarks Preserves numeric chain references, track bookmarks and row color,
   * including unknown stored color codes. Null color means unsupported; it is
   * incompatible with any supported color, including disabled code 00. Neither
   * direction is converted. Other rows and referenced definitions stay unchanged.
   * Retained row collections reflect replacements. Source bytes remain provenance.
   * @throws {@link M8ValidationError} for invalid index, input or incompatible
   * row-color layout; rejection leaves the bank unchanged.
   */
  setRow(index: number, row: SongRow): SongRow {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.rows)
      throw validationError(validationAt('Song.setRow', 'index'), 'an integer from 0 through 255');
    if (!(row instanceof SongRow) || !rowStates.has(row))
      throw validationError(`Song.rows[${index}]`, 'a valid SongRow instance');
    requireSchema(row,this.schema,'songRow',`Song.rows[${index}]`);
    const next = songRowFromValues(songRowStateOf(row),childSchema(this.schema,'songRow'));
    const supportsColor = this.rows[index]!.bookmarkColor !== null;
    if ((next.bookmarkColor !== null) !== supportsColor)
      throw validationError(`Song.rows[${index}].bookmarkColor`, supportsColor
        ? 'a row with color support matching the destination (not null); no automatic layout conversion'
        : 'a row without color support matching the destination (null); no automatic layout conversion');
    const slots = [...this.rows]; slots[index] = next;
    songRowSlots.set(this, updateCollection(this.rows, slots) as typeof this.rows);
    return next;
  }
  /** Replace instrument slot 00–7F with an independently owned copy.
   * @param index Zero-based instrument index, 0–127.
   * @param instrument A concrete Instrument instance, including None.
   * @returns The installed copy, not the supplied instance.
   * @remarks Clears every MIDI mapping in the instrument destination group for
   * this index, including unknown parameters and modulator parameters. Same-type
   * and same-instance replacements also clear mappings. Other slots and groups
   * retain their mappings; vacated mapping slots become null without compaction.
   * Modulators and the instrument table belong to the installed copy. An active
   * replacement shares its owned table with the corresponding Song table slot. None
   * retains that slot's bytes but removes its default instrument context. Replaced
   * instruments are detached from the Song; their later edits cannot affect it.
   * Phrase context follows the replacement. Source bytes/schema provenance and
   * EQ references are preserved; this does not emulate file-import conversions.
   * TYPE change and same-type file load are fixture-verified; applying cleanup
   * to every replacement, including None, is the accepted API contract.
   * @throws {@link M8ValidationError} for an invalid index or non-instrument input.
   * Rejection leaves instrument, table and mapping banks unchanged.
   */
  setInstrument<T extends AnyInstrument>(index: number, instrument: T): T {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= collectionSizes.Song.instruments)
      throw validationError(validationAt('Song.setInstrument', 'index'), 'an integer from 0 through 127');
    if (!(instrument instanceof Instrument) || !instrumentStates.has(instrument))
      throw validationError(`Song.instruments[${index}]`, 'a concrete Instrument instance');
    requireSchema(instrument,this.schema,'instrument',`Song.instruments[${index}]`);
    const next = instrumentFromValues(instrument as unknown as I, instrument.metadata) as T;
    const instruments = [...this.instruments]; instruments[index] = next;
    const tables = [...this.tables];
    if (next.table) tables[index] = next.table;
    else if(tables[index]!.instrument) tables[index]=new Table(tables[index]!);
    const mappings = this.midiMappings.map(mapping => {
      if (!mapping) return null;
      const destination = mappingInputs.get(mapping)!.destination;
      return destination.group === 5 && destination.index === index ? null : mapping;
    });
    instrumentTableSongs.delete(this.instruments[index]!);
    if(next.type!=='none') instrumentTableSongs.set(next,{song:this,index});
    songInstrumentSlots.set(this, updateCollection(this.instruments, instruments) as typeof this.instruments);
    songTableSlots.set(this, updateCollection(this.tables, tables) as typeof this.tables);
    songMappingSlots.set(this, updateCollection(this.midiMappings, mappings));
    for (const phrase of this.phrases) phraseInstruments.set(phrase, this.instruments);
    return next;
  }
  /** Clear slot 0–127 without changing other mappings. */
  clearMIDIMapping(index: number): void { mappingSlot(index, 'Song.clearMIDIMapping');const slots=[...this.midiMappings];slots[index]=null;songMappingSlots.set(this,updateCollection(this.midiMappings,slots)); }

  /** Resolve a chromatic key by numeric nibble, canonical ID or exact label.
   * @param input - Code 0–15, ID or label; only codes 0–11 are known authoring choices.
   * @returns An immutable named value; unknown numeric codes remain inspectable.
   * @throws {@link M8ValidationError} for invalid inputs or unknown names.
   */
  static resolveKey(input: number | string): EnumValue<typeof catalogs.project_6_5_0_scale_key> {
    return resolveEnum(catalogs.project_6_5_0_scale_key, input, validationAt('Song.resolveKey'), 15);
  }
  /** Song name; assign ASCII text within the schema-defined fixed field capacity. */
  get name(): string | null { return this.#settings.name; }
  set name(value: string) {
    if (typeof value !== 'string') throw validationError('Song.name', 'an ASCII name string');
    this.#set('name',value);
  }
  /** Tempo in BPM. Assign a finite value from 1 through 999 (verified on 6.6.3C). */
  get tempo(): number { return this.#settings.tempo; }
  set tempo(value: number) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || value > 999)
      throw validationError('Song.tempo', 'a finite BPM value from 1 through 999');
    this.#set('tempo',value);
  }
  /** Stored transpose byte, 0–255; no unverified signed interpretation is applied. */
  get transpose(): number { return this.#settings.transpose; }
  set transpose(value: number) { this.#set('transpose',value); }
  /** Selected groove bank index, 0–31 when authoring. Unknown stored indices survive copying. */
  get groove(): number { return this.#settings.groove; }
  set groove(value: number) {
    if (!Number.isInteger(value) || value < 0 || value >= collectionSizes.Song.grooves)
      throw validationError('Song.groove', `an integer from 0 through ${collectionSizes.Song.grooves-1}`);
    this.#set('groove',value);
  }
  /** Selected embedded Scale slot, 0–15. Changing it retains the key and all Scale definitions. */
  get scaleIndex(): number { return this.#settings.scaleIndex; }
  set scaleIndex(value: number) { this.#set('scaleIndex',value); }
  /** Immutable key label and stored code. Assign a known numeric code; use resolveKey for names. */
  get key(): EnumValue<typeof catalogs.project_6_5_0_scale_key> { return enumValue(catalogs.project_6_5_0_scale_key,this.#settings.key); }
  set key(value: number) { requireKnownEnum(atValidationPath('Song.key', () => Song.resolveKey(value)),'Song.key'); this.#set('key',value); }
  /** The actual selected Scale, identical to scales[scaleIndex]. Edit it directly; reference is read-only. */
  get scale(): Scale { return this.scales[this.scaleIndex]!; }
  /** Immutable live-quantization choice. Assign chain_length or steps with an integer count 1–255. */
  get liveQuantize(): LiveQuantize { return this.#settings.liveQuantize; }
  set liveQuantize(value: LiveQuantize) {
    const v=authoringOptions(value,'Song.liveQuantize',['mode','steps']);
    if (v.mode === 'chain_length' && v.steps !== undefined) throw validationError('Song.liveQuantize','chain_length without a steps field');
    this.#set('liveQuantize',v.mode === 'chain_length' ? {mode:'chain_length'} : v as LiveQuantize);
  }
  #set<K extends keyof SongSettingsValues>(key: K, value: SongSettingsValues[K]): void {
    const next={...this.#settings,[key]:value};
    validateSongSettings(next);
    this.#settings=immutableSnapshot(next);
  }
  /** Return a Scale View row label using the current selected Scale and key.
   * @param index - Zero-based interval row, 0–11.
   * @returns The note name, or null for an unknown stored key code.
   * @throws {@link M8ValidationError} for invalid interval indices.
   */
  scaleNoteDisplay(index: number): string | null {
    validateScaleIntervalIndex(index,validationAt('Song.scaleNoteDisplay', 'index'));
    return this.key.known ? this.scale.noteDisplay(index,this.key.value) : null;
  }
  /** Independently copy complete inputs, validating settings and schema-defined bank sizes.
   * @param values - Optional settings and bank overrides, or an existing Song to copy losslessly. Song table inputs define the shared tables for active instruments in slots 00–7F, superseding their input tables. Undeclared options are rejected; pass provenance separately.
   * @param schema - Explicit schema or firmware selection. Copies retain their context; clone() also retains provenance.
   * @throws {@link M8ValidationError} for invalid types, settings, bank sizes or element values.
   * @remarks Copy Song content and unknown stored settings; use clone() to retain source metadata.
   */
  constructor(values: SongOptions | undefined, schema: SchemaOptions);
  /** Copy Song content and unknown stored settings; use clone() to retain source metadata. */
  constructor(values: Song, schema?: SchemaOptions);
  constructor(values: SongOptions | Song = {}, schema?: SchemaOptions) {
    assertDomainInput(values, 'Song');
    super();
    const preserve = values instanceof Song || preservesEnums(values);
    bindSchema(this,'song',schema,'Song',values instanceof Song?values:undefined);
    transferSongEncoding(values,this);
    const sourceMetadata = metadata('song', constructionSources.get(values));
    let input: unknown = values;
    if (!preserve) {
      if (!values || typeof values !== 'object' || Array.isArray(values))
        throw validationError('Song', 'complete SongOptions or an existing Song');
      // Read caller-owned properties once, then normalize public authoring inputs.
      const overrides = authoringOptions(values, 'Song', ['directory', 'name', 'tempo', 'transpose', 'groove', 'scaleIndex', 'key', 'liveQuantize', 'midiSettings', 'mixer', 'effects', 'eqs', 'instruments', 'scales', 'tables', 'phrases', 'chains', 'grooves', 'rows', 'midiMappings']) as unknown as SongOptions;
      const defaults=canonicalDefaults<any>(`song/${this.schema.version}/default`);
      defaults.instruments=defaults.instruments.map((entry:{type:number;name:string})=>{if(entry.type!==255)throw new Error('Unexpected canonical Song instrument');return {type:'none',name:entry.name};});
      const supplied=completeDefaults(overrides,defaults) as Required<SongOptions>;
      // This nested choice is authoring input too, not a stored snapshot.
      const quantize = authoringOptions(supplied.liveQuantize, 'Song.liveQuantize', ['mode', 'steps']);
      if (quantize.mode === 'chain_length' && quantize.steps !== undefined) throw validationError('Song.liveQuantize', 'chain_length without a steps field');
      const liveQuantize = quantize.mode === 'chain_length' ? {mode:'chain_length'} : quantize;
      input = {...supplied, liveQuantize, eqs: songEQInputs(supplied.eqs), tables: songTableInputs(supplied.tables), chains: songChainInputs(supplied.chains), phrases: songPhraseInputs(supplied.phrases), instruments: songInstrumentInputs(supplied.instruments,this.schema), midiMappings: songMappingInputs(supplied.midiMappings), midiSettings: atValidationPath('Song.midiSettings', () => supplied.midiSettings instanceof MIDISettings ? supplied.midiSettings.clone() : new MIDISettings(supplied.midiSettings)), effects: atValidationPath('Song.effects', () => supplied.effects instanceof Effects ? supplied.effects.clone() : new Effects(supplied.effects,childSchema(this.schema,'effects'))), mixer: atValidationPath('Song.mixer', () => supplied.mixer instanceof Mixer ? supplied.mixer.clone() : new Mixer(supplied.mixer)), scales: songScaleInputs(supplied.scales,this.schema), rows: songRowInputs(supplied.rows,this.schema), grooves: songGrooveInputs(supplied.grooves)};
    }
    const directory=(input as SongOptions).directory;
    this.#directory=directory===undefined?'/Songs/':directory;
    if(!preserve)validateSongDirectory(this.#directory,this.schema);
    const effectInput=(input as SongOptions | SongState).effects;
    const effects=effectInput instanceof Effects ? effectInput.clone() : effectsFromValues(effectInput as EffectsState,this.schema.version as ModFXSchemaVersion);
    requireSchema(effects,this.schema,'effects','Song.effects');
    const v = validated('Song', input) as SongState;
    const settings=songSettingInput(v);
    validateSongSettings(settings);
    if (!preserve) validateSongAuthoring(settings);
    this.#settings=immutableSnapshot(settings);
    const instruments = v.instruments.map((x,index) => {
      if(x instanceof Instrument){ requireSchema(x,this.schema,'instrument',`Song.instruments[${index}]`); return x.clone(); }
      return constructInstrument(x,childSchema(this.schema,'instrument'));
    });
    // Every child below is newly constructed or explicitly cloned above. Adopt
    // those private children into stable collections; snapshotting this container
    // would clone the entire graph again and discard the first set of owners.
    const resources={
      eqs: v.eqs.map(eq => eqFromValues(eq)),
      instruments, scales: v.scales.map(x => scaleFromValues(x,undefined,childSchema(this.schema,'scale'))),
      tables: v.tables.map((x,index) => new Table(preserveEnums(x) as unknown as TableOptions, instruments[index]?.type!=='none'?instruments[index]:undefined)), phrases: v.phrases.map(x => new Phrase(preserveEnums(x) as unknown as PhraseOptions, instruments)),
      chains: v.chains.map(x => new Chain(preserveEnums(x))), grooves: v.grooves.map(x => grooveFromValues(x)),
      rows: v.rows.map(x => songRowFromValues(x,childSchema(this.schema,'songRow'))),
      metadata: sourceMetadata,
    };
    const {instruments: ownedInstruments, tables: ownedTables, scales: ownedScales, grooves: ownedGrooves, eqs: ownedEQs, chains: ownedChains, phrases: ownedPhrases, rows: ownedRows, ...otherResources} = resources;
    this.#midiSettings=midiSettingsFromValues(v.midiSettings);
    this.#mixer=mixerFromValues(v.mixer);
    this.#effects=effects;
    // validated(Song) established schema bank lengths; mapping preserves them.
    songRowSlots.set(this, stableCollection(ownedRows) as unknown as typeof this.rows);
    songPhraseSlots.set(this, stableCollection(ownedPhrases) as unknown as typeof this.phrases);
    songChainSlots.set(this, stableCollection(ownedChains) as unknown as typeof this.chains);
    songEQSlots.set(this, stableCollection(ownedEQs) as unknown as typeof this.eqs);
    songGrooveSlots.set(this, stableCollection(ownedGrooves) as unknown as typeof this.grooves);
    songScaleSlots.set(this, stableCollection(ownedScales) as unknown as typeof this.scales);
    songInstrumentSlots.set(this, stableCollection(ownedInstruments) as unknown as typeof this.instruments);
    // Tables were constructed against these exact owned instruments above.
    const sharedTables=ownedTables;
    songTableSlots.set(this, stableCollection(sharedTables) as unknown as typeof this.tables);
    (ownedInstruments as unknown as readonly AnyInstrument[]).forEach((instrument,index)=>{
      if(instrument.type!=='none') {
        instrumentTables.set(instrument,sharedTables[index]! as Table);
        instrumentTableSongs.set(instrument,{song:this,index});
      }
    });
    Object.defineProperties(this,Object.getOwnPropertyDescriptors(otherResources));
    Object.defineProperties(this, {
      scales: {enumerable:true, get: () => songScaleSlots.get(this)!},
      grooves: {enumerable:true, get: () => songGrooveSlots.get(this)!},
      eqs: {enumerable:true, get: () => songEQSlots.get(this)!},
      chains: {enumerable:true, get: () => songChainSlots.get(this)!},
      phrases: {enumerable:true, get: () => songPhraseSlots.get(this)!},
      rows: {enumerable:true, get: () => songRowSlots.get(this)!},
      midiMappings: {enumerable:true, get: () => songMappingSlots.get(this)!},
      instruments: {enumerable:true, get: () => songInstrumentSlots.get(this)!},
      tables: {enumerable:true, get: () => songTableSlots.get(this)!},
    });
    songMappingSlots.set(this,stableCollection(v.midiMappings.map(x=>x===null?null:createSongMIDIMapping(preserve?preserveEnums(mappingOptionsFromState(x)):mappingOptionsFromState(x),this))));
    if(!preserve) {
      const seen=new Set<string>();
      for(const m of this.midiMappings) if(m) {const d=mappingInputs.get(m)!.destination;const key=`${d.group}:${d.index}:${d.parameter}`;
        if(seen.has(key))throw validationError('Song.midiMappings.destination','unique destinations');seen.add(key);}
    }
    exposeAccessors(this,['directory','name','tempo','transpose','groove','scaleIndex','key','liveQuantize','scale','mixer','effects','midiSettings']);
    for (const phrase of this.phrases) phraseInstruments.set(phrase, this.instruments);
    Object.freeze(this);
    registerDomainInstance(this, Song.prototype);
  }
  /** Independently clone all banks and settings, retaining original source metadata and unknown values.
   * @throws {@link M8ValidationError} if called with a forged or incompatible instance.
   */
  clone(): Song { requireDomainInstance(this, Song.prototype, validationAt('Song.clone')); return songFromValues(this as unknown as SongState, this.metadata, {schemaVersion:this.schema.version}); }
  /** @internal */
  [cloneDomain](): Song { return this.clone(); }
}
/** @internal Reader-only path preserving original unknown settings. */
export function songFromValues(values: SongState, options?: MetadataOptions, schema?: SchemaOptions): Song {
  const snapshot=options ? metadata('song',options) : undefined;
  const input=snapshot ? withSource(values,snapshot) : preserveEnums(values);
  return new Song(input as unknown as SongOptions,schema ?? {schemaVersion:snapshot?.schemaVersion!});
}
/** Union of supported public domain variants. @category File Operations */
export type M8File = Song | AnyInstrument | Scale | Theme;

function checkedSlots(instrument: Instrument, index: number, context: string): readonly AnyModulator[] {
  const slots = instrumentSlots.get(instrument);
  if (!slots || !Number.isInteger(index) || index < 0 || index >= slots.length)
    throw validationError(validationAt(context, 'index'), 'an integer from 0 through 3 on an active instrument');
  return slots;
}
function numericParameters(parameters: object): unknown {
  return transferParameterEncoding(parameters,Object.fromEntries(Object.entries(parameters).map(([key, value]) => [key, typeof value === 'object' && value !== null ? value.value : value])));
}

/** @internal Writer validation and private RGB projection. */
export function themeWriteState(theme: Theme): ThemeRGBState {
  requireDomainInstance(theme, Theme.prototype, validationAt('writeTheme','theme'));
  return Theme.prototype[themeWriterState].call(theme);
}

/** @internal Validate writer input without trusting structural lookalikes. */
export function checkInstrumentWriteInput(instrument:Instrument): asserts instrument is None | Sampler | Wavsynth | Macrosynth | FMSynth | Hypersynth | External | MIDIOut {
  requireDomainInstance(instrument,Instrument.prototype,validationAt('writeInstrument','instrument'));
  if(instrument.type!=='none' && instrument.type!=='sampler' && instrument.type!=='wavsynth' && instrument.type!=='macrosynth' && instrument.type!=='fm_synth' && instrument.type!=='hypersynth' && instrument.type!=='external' && instrument.type!=='midi_out') throw validationError(validationAt('writeInstrument','instrument','type'),'a supported Instrument type');
}

/** @internal Validate Song writer input using the actual registered instance. */
export function checkSongWriteInput(song:Song):void {
  requireDomainInstance(song,Song.prototype,validationAt('writeSong','song'));
}


/** @internal Text reconstruction of constructor-only None.name on an already detached object. */
export function reconstructNoneName(value: None, name: string): void {
  requireDomainInstance(value,None.prototype,'None');
  const checked=new None({name},{schemaVersion:value.schema.version});
  instrumentStates.set(value,instrumentState(checked));
}
/** @internal Reinstall a same-Song mapping after validated edits on a detached import.
 * Public assignment deliberately validates complete inputs; reconstruction retains unchanged outliers.
 */
export function restoreImportedMapping(song: Song, index: number, mapping: MIDIMapping): void {
  mappingSlot(index,'readSong');
  requireDomainInstance(mapping,MIDIMapping.prototype,'MIDIMapping');
  if(mappingOwners.get(mapping)!==song)throw new Error('Imported mapping owner mismatch');
  const slots=[...song.midiMappings];slots[index]=mapping;
  songMappingSlots.set(song,updateCollection(song.midiMappings,slots));
}

/** @internal A text snapshot is encoding preservation, not original record provenance. */
export function clearTextImportInstrumentSources(song: Song): void {
  requireDomainInstance(song,Song.prototype,'Song');
  for(const instrument of song.instruments)instrumentMetadata.delete(instrument);
}
