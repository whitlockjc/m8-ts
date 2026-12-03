import {validateErrorOptions} from './error-options';
import {isByteArray} from './bytes';
import {schemaConstraints} from '../generated/schema-constraints';
import {constructorShapes} from '../generated/constructor-shapes';
import {validationRules} from '../generated/validation-rules';

/** Property names and numeric indices relative to a validation context.
 * @category Errors
 */
export type ValidationPath = readonly (string | number)[];

/** A failed public API argument, constructor or edit validation.
 * @category Errors
 * @remarks Invalid edits leave previous state intact. Path segments address the input or receiver
 * identified by context; an empty path identifies that whole value. Rejected inputs need not
 * exist in the receiver. Setter paths name the public property, not its internal resolver.
 * Nested constructor paths include parent fields and numeric collection indices.
 * Method contexts are explicit: an invalid Song.setScale index reports context
 * "Song.setScale" and path ["index"]. Once an index is valid, replacement validation
 * can identify the destination (context "Song", path ["scales", 0, ...]).
 * Nested errors remain available through cause. Inspect code, context, path and
 * expected instead of parsing message.
 */
export class M8ValidationError extends TypeError {
  /** Stable validation category. */
  readonly code = 'INVALID_VALUE';
  /** Immutable, independently copied property names and indices. */
  readonly path: ValidationPath;
  /** Root API type or operation, excluded from path segments. */
  readonly context: string;
  /** Human-readable correction guidance; wording may evolve. */
  readonly expected: string;
  /** Describe an invalid API input with a structured path and optional underlying cause.
   * @param context - Public type or operation name; a string, without coercion.
   * @param path - An array of strings and nonnegative safe-integer indices. Captured once, validated, then frozen independently.
   * @param expected - Corrective guidance as a string, without coercion.
   * @param options - Optional non-null, non-array Error options object. Cause may be any value and is retained by reference; other keys are ignored.
   * @throws TypeError for invalid constructor inputs (a native error, not M8ValidationError).
   * @remarks Empty strings and an empty path are valid. Inherited cause is supported.
   * Exceptions from caller iterators/getters propagate unchanged. Diagnostic wording may evolve.
   */
  constructor(context: string,
    path: ValidationPath, expected: string,
    options?: ErrorOptions) {
    if (typeof context !== 'string') throw new TypeError('M8ValidationError.context: expected a string');
    if (typeof expected !== 'string') throw new TypeError('M8ValidationError.expected: expected a string');
    validateErrorOptions(options, 'M8ValidationError');
    if (!Array.isArray(path)) throw new TypeError('M8ValidationError.path: expected an array of property names and nonnegative safe-integer indices');
    const captured = Array.from(path);
    if (captured.some(p => typeof p !== 'string' && (typeof p !== 'number' || !Number.isSafeInteger(p) || p < 0)))
      throw new TypeError('M8ValidationError.path: expected only strings and nonnegative safe-integer indices');
    const copy = Object.freeze(captured);
    super(`${formatLocation(context, copy)}: expected ${expected}`, options);
    this.name = 'M8ValidationError';
    this.context = context;
    this.expected = expected;
    this.path = copy;
    Object.defineProperty(this, 'path', {value: copy, writable: false, configurable: false});
  }
}
function formatLocation(context: string, path: ValidationPath): string {
  return context + path.map(p => typeof p === 'number' ? `[${p}]` : /^[A-Za-z_$][\w$]*$/.test(p) ? `.${p}` : `[${JSON.stringify(p)}]`).join('');
}
/** @internal Explicit operation context, or a compact constructor/property location. */
export type ValidationLocation = string | {readonly context: string; readonly path: ValidationPath};
/** @internal Method names are supplied explicitly, never inferred from properties. */
export function validationAt(context: string, ...path: (string | number)[]): ValidationLocation {
  return {context, path};
}
function location(value: ValidationLocation): {context: string; path: ValidationPath} {
  if (typeof value !== 'string') return value;
  const context = value.match(/^[^.\[]+/)?.[0] ?? value;
  const path: (string | number)[] = [];
  const tokens = /\.([^.[\]]+)|\[(\d+|"(?:[^"\\]|\\.)*")\]/g;
  for (const match of value.slice(context.length).matchAll(tokens)) path.push(match[1] ?? JSON.parse(match[2]!));
  return {context, path};
}
/** @internal Append literal segments without changing the operation context. */
export function validationChild(at: ValidationLocation, ...segments: (string | number)[]): ValidationLocation {
  const {context, path} = location(at);
  return {context, path: [...path, ...segments]};
}
/** @internal */
export function validationError(at: ValidationLocation, expected: string, options?: ErrorOptions): M8ValidationError {
  const {context, path} = location(at);
  return new M8ValidationError(context, path, expected, options);
}
/** @internal Preserve literal input property names, including punctuation. */
export function validationProperty(at: string, key: PropertyKey): string;
export function validationProperty(at: ValidationLocation, key: PropertyKey): ValidationLocation;
export function validationProperty(at: ValidationLocation, key: PropertyKey): ValidationLocation {
  return typeof at === 'string' ? `${at}[${JSON.stringify(String(key))}]` : validationChild(at, String(key));
}
/** @internal Rebase a child error without losing its corrective guidance or original cause. */
export function rebaseValidationError(error: M8ValidationError, at: ValidationLocation): M8ValidationError {
  const {context, path} = location(at);
  return new M8ValidationError(context, [...path, ...error.path], error.expected, {cause: error});
}
/** @internal */
export function validationLocation(error: M8ValidationError): string { return formatLocation(error.context, error.path); }
const fail = (path: string, expected: string): never => {throw validationError(path, expected);};
type Issue = {path: string; expected: string};
const {nodes, roots} = constructorShapes;
const allowedExtras = new Set(['raw', 'schemaVersion', 'metadata']);

// The generated graph checks the full public shape, including correlated enum
// literals and variant-specific settings. No TypeScript compiler is used at runtime.
function shape(id: number, value: unknown, path: string, depth = 0, allowStorageExtras = true): Issue | undefined {
  if (depth > 64) return {path, expected: 'an acyclic domain value'};
  const n = nodes[id];
  const bad = (expected: string): Issue => ({path, expected});
  switch (n.kind) {
    case 'undefined': return value === undefined ? undefined : bad('undefined');
    case 'literal': return value === n.value ? undefined : bad(JSON.stringify(n.value));
    case 'number': return typeof value === 'number' && Number.isFinite(value) ? undefined : bad('a finite number');
    case 'string': return typeof value === 'string' ? undefined : bad('a string');
    case 'boolean': return typeof value === 'boolean' ? undefined : bad('a boolean');
    case 'bytes': return isByteArray(value) ? undefined : bad('a Uint8Array');
    case 'tuple':
    case 'array': {
      if (!Array.isArray(value)) return bad('an array');
      if (n.kind === 'tuple' && value.length !== n.items.length) return bad(`exactly ${n.items.length} entries (received ${value.length})`);
      for (let i=0;i<value.length;i++) {
        if (!Object.prototype.hasOwnProperty.call(value,i)) return {path:`${path}[${i}]`,expected:'a present element (sparse arrays are invalid)'};
        const issue=shape(n.kind==='tuple'?n.items[i]:n.item,value[i],`${path}[${i}]`,depth+1,allowStorageExtras);
        if(issue)return issue;
      }
      return;
    }
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value) || isByteArray(value)) return bad('an object');
      const v=value as Record<string, unknown>;
      const storedType = n.fields.type && nodes[n.fields.type.type];
      const instrumentShape = !!n.fields.name && (path === 'None' || path === 'MIDIOut' ||
        (storedType?.kind === 'literal' && ['none','midi_out'].includes(storedType.value)));
      const unsupported = !instrumentShape ? [] : v.type === 'none'
        ? ['transpose','tableTick','eqIndex','table','modulators','filter','amplifier','mixer']
        : v.type === 'midi_out' ? ['filter','amplifier','mixer'] : [];
      for(const ownKey of allowStorageExtras ? Object.keys(v) : Reflect.ownKeys(v)) {
        if (typeof ownKey !== 'string') return {path:validationProperty(path, ownKey),expected:'a declared field for this object type'};
        const key = ownKey;
        // Uniform public Instrument properties are null when the stored variant
        // has no mapped component. Only null is permitted for these extra fields.
        if (!Object.prototype.hasOwnProperty.call(n.fields,key) && unsupported.includes(key) && v[key] === null) continue;
        // Concrete constructors accept their own discriminator when cloning.
        if(!Object.prototype.hasOwnProperty.call(n.fields,key) && !(allowStorageExtras && (allowedExtras.has(key) || (depth===0 && key==='type'))))return {path:validationProperty(path, key),expected:'a declared field for this object type'};
      }
      for(const [key, field] of Object.entries(n.fields) as [string,{type:number;optional:boolean}][]) {
        if(field.optional && v[key]===undefined)continue;
        const issue=shape(field.type,v[key],`${path}.${key}`,depth+1,allowStorageExtras);if(issue)return issue;
      }
      return;
    }
    case 'union': {
      let best: Issue | undefined;
      for(const branch of n.items as number[]) {
        const b=nodes[branch];
        // Avoid testing every catalog entry for every FX/enum in a Song.
        if(b.kind==='object' && value && typeof value==='object') {
          const v=value as Record<string,unknown>;
          let mismatch=false;
          for(const key of ['type','known','value','mode']) {
            const f=b.fields[key], t=f && nodes[f.type];
            if(t?.kind==='literal' && v[key]!==t.value){mismatch=true;break;}
          }
          if(mismatch)continue;
        }
        const issue=shape(branch,value,path,depth+1,allowStorageExtras);
        if(!issue)return;
        if(!best || issue.path.length>best.path.length)best=issue;
      }
      return best ?? bad('a supported variant with matching discriminator, code and labels');
    }
    default: return bad('a supported generated constructor shape');
  }
}
function each(value: unknown, segments: string[], path: string, check: (v: unknown,p: string)=>void): void {
  if(!segments.length){check(value,path);return;}
  const [head,...tail]=segments;
  if(value===null || value===undefined)return;
  if(head==='*') {if(Array.isArray(value))value.forEach((v,i)=>each(v,tail,`${path}[${i}]`,check));return;}
  each((value as Record<string,unknown>)[head!],tail,`${path}.${head}`,check);
}
function constraints(name: string, value: unknown) {
  for(const [path,r] of Object.entries(validationRules[name]||{}))each(value,path.split('.'),name,(v,p)=>{
    if(v===null || v===undefined)return; // Nullable sentinels/optional versioned fields.
    if(r.length!==undefined){if(!Array.isArray(v)||v.length!==r.length)fail(p,`exactly ${r.length} entries (received ${Array.isArray(v)?v.length:'non-array'})`);return;}
    if(r.stringLength!==undefined){if(typeof v!=='string'||v.length>r.stringLength||/[^\x01-\x7f]/.test(v))fail(p,`an ASCII string of at most ${r.stringLength} bytes without NUL`);return;}
    if(r.min!==undefined){
      // Named values and unknown toggles expose their original stored number.
      if(typeof v==='boolean')return;
      const numeric=typeof v==='object'?(v as {value:unknown}).value:v;
      if(typeof numeric!=='number'||!Number.isFinite(numeric))fail(p,'a finite number');
      const stored=(numeric as number)*(r.scale??1)-(r.offset??0);
      const rounded=Math.round(stored);
      const integral=!r.integer || (r.scale ? numeric===(rounded+(r.offset??0))/r.scale : Number.isInteger(stored));
      const bounded=r.integer && r.scale ? rounded : stored;
      if(r.nullSentinel && numeric===r.max)fail(p,'null for the stored unset sentinel');
      if(bounded<r.min || bounded>r.max || !integral)fail(p,`a finite number from ${(r.min+(r.offset??0))/(r.scale??1)} through ${(r.max+(r.offset??0))/(r.scale??1)}${r.integer?` in increments of ${1/(r.scale??1)}`:''} (${r.source})`);
    }
  });
}
export function validateConstructor(name: string, value: unknown, allowStorageExtras = true): void {
  const root=roots[name];if(root===undefined)throw new Error(`Missing constructor validator: ${name}`);
  constraints(name,value);
  const issue=shape(root,value,name,0,allowStorageExtras);if(issue)fail(issue.path,issue.expected);
  const v=value as any;
  if(name==='EQBand' && v.gain!==v.gainHundredths/100)fail(name+'.gain','gainHundredths / 100');
  if(name==='ScaleInterval' && v.offset!==v.offsetHundredths/100)fail(name+'.offset','offsetHundredths / 100');
  if(name==='Scale'){
    if(v.tuningHz!==440+v.tuningOffsetHz)fail(name+'.tuningHz','440 + tuningOffsetHz');
    v.intervals.forEach((note:any,i:number)=>{if(note.enabled!==((v.enabledNotes & (1<<i))!==0))fail(`${name}.intervals[${i}].enabled`,'the enabledNotes bit value');});
  }
  if(name==='SongRow')v.bookmarks.tracks.forEach((enabled:boolean,i:number)=>{if(enabled!==((v.bookmarks.trackMask & (1<<i))!==0))fail(`${name}.bookmarks.tracks[${i}]`,'the trackMask bit value');});
  if(name==='Groove')v.swing.forEach((s:number|null,i:number)=>{
    const a=v.steps[i*2], b=v.steps[i*2+1];const expected=a===null||b===null||a<=0||b<=0||a>=255||b>=255?null:Math.floor(1000*a/(a+b))/10;
    if(s!==expected)fail(`${name}.swing[${i}]`,'the percentage computed from its tick pair');
  });
}
export function withType<T extends object, K extends string>(values: T, type: K): T & {type: K} {
  if(!values || typeof values!=='object' || Array.isArray(values))fail(type,'an object');
  if('type' in values && values.type!==type)fail(type+'.type',JSON.stringify(type));
  return {...values,type};
}
/** @internal Run child validation at its public parent path. */
export function atValidationPath<T>(at: ValidationLocation, create: () => T): T {
  try { return create(); } catch (error) {
    if (error instanceof M8ValidationError) throw rebaseValidationError(error, at);
    throw error;
  }
}
