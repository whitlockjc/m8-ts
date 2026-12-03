import {parseJSONText} from './json-text';
import Ajv from 'ajv';
import {diagnosticSchema} from './object-validation';
import {parseDocument, visit, isScalar} from 'yaml';
import {Instrument,Song,Table,Phrase} from './models';
import {construct,copy,project,edit} from './object-data';
import type {FileKind,FileObject,Rule,Definitions} from './object-data';
import {M8ReadError} from './parser';
import {M8ValidationError} from './validation';
import type {ValidationPath} from './validation';
declare function require(id: string): unknown;

/** Binary file input; the default when options are omitted. @category File Operations */
export interface BinaryFormatOptions {
  /** Binary M8 file bytes; may be omitted. */
  readonly format?: 'm8';
}
/** Explicit text input format. The document supplies its exact schema version. @category File Operations */
export interface TextReadOptions {
  /** Explicit textual representation; no format sniffing. */
  readonly format: 'json' | 'yaml';
}
/** Text output with an optional lossless byte snapshot. @category File Operations */
export type TextWriteOptions = {
  /** Include current encoded bytes (default true). False requires authoring-valid semantic values. */
  readonly preserveBytes?: boolean;
} & ({
  readonly format: 'json';
  readonly compact?: never;
  readonly comments?: never;
} | {
  readonly format: 'yaml';
  /** Compact scalar-only objects of up to three fields when they fit within 120 columns. Defaults to false; does not omit data. */
  readonly compact?: boolean;
  /** Add schema/context-derived YAML comments for positions, Sampler mode amounts, known global EQ targets and FX command labels using editing context. Defaults to false. */
  readonly comments?: boolean;
});
/** Accepted typed file reader formats. @category File Operations */
export type FileReadOptions = BinaryFormatOptions | TextReadOptions;
/** Accepted file writer formats. @category File Operations */
export type FileWriteOptions = BinaryFormatOptions | TextWriteOptions;

type Document = {formatVersion: 1; kind: FileKind; schemaVersion: string; data: Record<string,any>; preservation?: {encoding:'base64'; bytes:string}};
const schema=require('../../generated/object-format.json') as {oneOf:Rule[];$defs:Definitions};
const ajv=new Ajv({strict:true,multipleOfPrecision:8,inlineRefs:false});
ajv.addKeyword('x-enum-labels');
ajv.addKeyword('x-m8-number-format');
ajv.addKeyword('x-m8-enum');
ajv.addKeyword('x-m8-enum-context');
ajv.addKeyword('x-m8-context-comment');
ajv.addKeyword('x-m8-item-label');
ajv.addKeyword('x-m8-decimal-precision');
const validators=new Map<Rule,ReturnType<Ajv['compile']>>();
const diagnosticValidators=new Map<Rule,ReturnType<Ajv['compile']>>();
function route(kind:FileKind,version:string,preserved:boolean):Rule|undefined {
  return schema.oneOf.find(r=>r.properties!.kind!.const===kind && r.properties!.schemaVersion!.const===version && ('preservation' in r.properties!)===preserved);
}
function fail(context:string, path:ValidationPath, expected:string, cause?:unknown): never {
  throw new M8ValidationError(context,path,expected,cause === undefined ? undefined : {cause});
}
/** @internal Capture options once; caller getter exceptions propagate. */
export function fileFormat(options:unknown, context:string): {format:'m8'|'json'|'yaml'; preserveBytes:boolean; compact:boolean; comments:boolean} {
  if(options === undefined)return {format:'m8',preserveBytes:true,compact:false,comments:false};
  if(options === null || typeof options !== 'object' || Array.isArray(options))fail(context,['options'],'a format options object');
  const captured:Record<string,unknown>={};
  const keys=['format', ...(context.startsWith('write') ? ['preserveBytes','compact','comments']:[])];
  for(const key of Reflect.ownKeys(options)) {
    if(typeof key !== 'string' || !keys.includes(key))fail(context,['options',String(key)],'a supported format option');
  }
  for(const key of keys)if(key in options)captured[key]=(options as Record<string,unknown>)[key];
  const format=captured.format === undefined ? 'm8' : captured.format;
  if(format !== 'm8' && format !== 'json' && format !== 'yaml')fail(context,['options','format'],'m8, json, or yaml');
  if('preserveBytes' in captured && (format === 'm8' || (captured.preserveBytes !== undefined && typeof captured.preserveBytes !== 'boolean')))
    fail(context,['options','preserveBytes'],'a boolean for JSON/YAML output only');
  if('compact' in captured && (format !== 'yaml' || (captured.compact !== undefined && typeof captured.compact !== 'boolean')))
    fail(context,['options','compact'],'a boolean for YAML output only');
  if('comments' in captured && (format !== 'yaml' || (captured.comments !== undefined && typeof captured.comments !== 'boolean')))
    fail(context,['options','comments'],'a boolean for YAML output only');
  return {format,preserveBytes:captured.preserveBytes !== false,compact:captured.compact === true,comments:captured.comments === true};
}
function documentObject(value:unknown,context:string,kind:FileKind|'M8'):Record<string,unknown> {
  if(value === null || typeof value !== 'object' || Array.isArray(value))fail(context,[],`a complete ${kind} object document`);
  return value as Record<string,unknown>;
}
function documentRoute(value:unknown, context:string, kind:FileKind):Rule {
  const doc=documentObject(value,context,kind);
  if(doc.formatVersion !== 1)fail(context,['formatVersion'],'object format version 1');
  if(doc.kind !== kind)fail(context,['kind'],kind);
  const selected=route(kind,doc.schemaVersion as string,Object.hasOwn(doc,'preservation'));
  if(!selected)fail(context,['schemaVersion'],`a supported exact ${kind} schema version`);
  return selected;
}
function validate(value:unknown, context:string, kind:FileKind): asserts value is Document {
  const selected=documentRoute(value,context,kind);
  let validator=validators.get(selected);
  if(!validator){validator=ajv.compile({...selected,$defs:schema.$defs});validators.set(selected,validator);}
  if(!validator(value)) {
    // Acceptance always comes from the unchanged canonical schema. On failure,
    // diagnose only the branch selected by a recognized discriminator.
    const originalErrors=validator.errors!;
    let diagnostic=diagnosticValidators.get(selected);
    if(!diagnostic){diagnostic=ajv.compile(diagnosticSchema({...selected,$defs:schema.$defs}));diagnosticValidators.set(selected,diagnostic);}
    diagnostic(value);
    const errors=diagnostic.errors?.filter(error=>error.keyword!=='if') ?? originalErrors;
    const error=[...(errors.length?errors:originalErrors)].sort((a,b)=>b.instancePath.split('/').length-a.instancePath.split('/').length)[0]!;
    const segments=error.instancePath.split('/').slice(1).map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~'));
    let cursor:unknown=value;
    const path:(string|number)[]=segments.map(segment=>{const key=Array.isArray(cursor)?Number(segment):segment; cursor=(cursor as Record<string|number,unknown>)?.[key]; return key;});
    if(error.keyword === 'required')path.push(error.params.missingProperty);
    if(error.keyword === 'additionalProperties')path.push(error.params.additionalProperty);
    fail(context,path,`${error.message}; use a complete document matching the shared object format`,error);
  }
}
function parse(text:string, format:'json'|'yaml',kind:FileKind|'M8'):unknown {
  try {
    let value:unknown;
    let songDocument:boolean;
    if(format==='json') {
      value=parseJSONText(text);
      songDocument=kind==='song' || (kind==='M8' && value!==null && typeof value==='object'
        && Object.hasOwn(value,'kind') && (value as {kind:unknown}).kind==='song');
    } else {
      const doc=parseDocument(text,{uniqueKeys:true,version:'1.2',schema:'core'});
      if(doc.errors.length || doc.warnings.length)throw doc.errors[0] ?? doc.warnings[0];
      visit(doc,{Pair(_key,pair) {
        if(!isScalar(pair.key) || typeof pair.key.value !== 'string')throw new Error('Object document mapping keys must be strings');
      }});
      songDocument=(kind==='M8'?doc.get('kind'):kind)==='song';
      value=doc.toJS({maxAliasCount:songDocument?100000:100});
    }
    const active=new Set<object>(); let visited=0;
    function check(v:unknown):void {
      if(++visited>(songDocument?2000000:10000))throw new Error('Object document exceeds node budget');
      if(v === null || typeof v !== 'object')return;
      if(active.has(v))throw new Error('Cyclic object document');
      active.add(v); for(const child of Object.values(v))check(child); active.delete(v);
    }
    check(value);return value;
  } catch(cause) {throw new M8ReadError('INVALID_FILE',`Malformed ${format.toUpperCase()} ${kind} document`,{cause});}
}
function encode(bytes:Uint8Array):string {return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));}

/** @internal Binary parsing remains in the existing typed readers. */
export function readText<T extends FileObject>(input:unknown,format:'json'|'yaml',kind:FileKind,readBinary:(bytes:Uint8Array)=>T):T {
  const context='read'+kind[0]!.toUpperCase()+kind.slice(1);
  if(typeof input!=='string')fail(context,['input'],'a string for JSON/YAML');
  return readDocument(parse(input,format,kind),kind,context,readBinary);
}
/** @internal Route text using its explicit kind, without parsing it twice. */
export function readAnyText(input:unknown,format:'json'|'yaml',readBinary:(bytes:Uint8Array)=>FileObject):FileObject {
  if(typeof input!=='string')fail('readM8',['input'],'a string for JSON/YAML');
  const doc=documentObject(parse(input,format,'M8'),'readM8','M8');
  const kind=doc.kind;
  if(!['scale','theme','instrument','song'].includes(kind as string))fail('readM8',['kind'],'scale, theme, instrument, or song');
  return readDocument(doc,kind as FileKind,'readM8',readBinary);
}
const {transformEnums}=require('../../generated/object-enums.js') as {transformEnums(value:unknown,schema:unknown,options?:{mode?:'encode'|'decode';skipContext?:boolean;catalog?:(name:string,path:ValidationPath)=>Record<string,string>;fail?:(path:ValidationPath,expected:string)=>never}):Document};
function enumCatalogs(song:Song,doc:Document) {
  const cache=new Map<string,Record<string,string>>();
  return (_name:string,path:ValidationPath):Record<string,string>=>{
    const mapping=doc.data.midiMappings[path[2] as number];
    const {group,index}=mapping.destination,key=`${group}:${index}`;
    let result=cache.get(key);
    if(!result){
      result={};
      for(let code=0;code<=255;code++){
        try{const choice=song.resolveMIDIMappingParameter(group,index,code);if(choice.known)result[code]=choice.label;}
        catch(cause){if(!(cause instanceof M8ValidationError))throw cause;}
      }
      cache.set(key,result);
    }
    return result;
  };
}
function readDocument<T extends FileObject>(input:unknown,kind:FileKind,context:string,readBinary:(bytes:Uint8Array)=>T):T {
  documentRoute(input,context,kind);
  const selected=route(kind,(input as Document).schemaVersion,false)!;
  const enumOptions={fail:(path:ValidationPath,expected:string)=>fail(context,path,expected)};
  let doc=transformEnums(input,{...selected,$defs:schema.$defs},{...enumOptions,skipContext:true});
  validate(doc,context,kind);
  let result:FileObject;
  if(doc.preservation){
    let baseline:T;
    try {
      const bytes=Uint8Array.from(atob(doc.preservation.bytes),c=>c.charCodeAt(0));
      if(encode(bytes)!==doc.preservation.bytes)throw new Error('Noncanonical Base64');
      baseline=readBinary(bytes);
    } catch(cause){fail(context,['preservation','bytes'],`canonical Base64 containing a supported standalone ${kind} file`,cause);}
    const actualKind=baseline instanceof Instrument?'instrument':baseline.schema.kind;
    if(actualKind!==kind)fail(context,['preservation','bytes'],'bytes matching the document kind');
    if(baseline.schema.version!==doc.schemaVersion)fail(context,['preservation','bytes'],'bytes matching schemaVersion');
    // Reader callbacks create a fresh Song with text-import provenance. It is
    // already detached and safe to edit; do not rebuild its entire graph.
    result=baseline instanceof Song?baseline:copy(baseline);
  }else result=construct(kind,kind==='song'?{...doc.data,midiMappings:doc.data.midiMappings.map(()=>null)}:doc.data,doc.schemaVersion,context);
  if(result instanceof Song){
    // Install final owners before resolving mapping labels. Instrument replacement
    // may clear old mappings; do not reinstall them against the new owner here.
    // The complete document's explicit mappings are validated and staged below.
    edit(result,doc.data,selected.properties!.data!,schema.$defs,context,['data'],{deferMIDIMappings:true});
    doc=transformEnums(doc,{...selected,$defs:schema.$defs},{...enumOptions,catalog:enumCatalogs(result,doc)});
  }
  validate(doc,context,kind);
  edit(result,doc.data,selected.properties!.data!,schema.$defs,context);
  return result as T;
}
const {formatObjectYaml}=require('../../generated/object-yaml.js') as {formatObjectYaml(value:unknown,schema:unknown,options?:{compact:boolean;comments:boolean;fieldComments?:ReadonlyMap<string,string>}):string};
/** Private presentation hints; reuse container resolution without simulating playback. */
function fxComments(value:FileObject):ReadonlyMap<string,string> {
  const result=new Map<string,string>();
  function collect(container:Table|Phrase,path:(string|number)[]) {
    container.rows.forEach((row,index)=>{
      for(const slot of ['fx1','fx2','fx3'] as const) {
        if(row[slot].command===null)continue;
        const resolved=container.resolveFX(index,slot);
        const label=resolved.status==='resolved'?resolved.command.label:
          resolved.status==='requires_instrument'?'Instrument context required':
          resolved.status==='unrecognized'?'Unknown FX command':undefined;
        if(label)result.set(JSON.stringify([...path,'rows',index,slot]),label);
      }
    });
  }
  if(value instanceof Song) {
    value.tables.forEach((table,index)=>collect(table,['data','tables',index]));
    value.phrases.forEach((phrase,index)=>collect(phrase,['data','phrases',index]));
  }else if(value instanceof Instrument && value.table)collect(value.table,['data','table']);
  return result;
}
/** @internal Byte callback validates the genuine instance and snapshots current edits. */
export function writeText<T extends FileObject>(value:T,format:'json'|'yaml',preserveBytes:boolean,kind:FileKind,writeBinary:(value:T)=>Uint8Array,compact=false,comments=false):string {
  const context='write'+kind[0]!.toUpperCase()+kind.slice(1);
  const bytes=writeBinary(value);
  const rule=route(kind,value.schema.version,false)!;
  const doc:Document={formatVersion:1,kind,schemaVersion:value.schema.version,data:project(value,rule.properties!.data!,schema.$defs,['data'],context,true)};
  if(preserveBytes)doc.preservation={encoding:'base64',bytes:encode(bytes)};
  try {
    validate(doc,context,kind);
    if(!preserveBytes)construct(kind,doc.data,doc.schemaVersion,context);
  }catch(cause){
    if(cause instanceof M8ValidationError && !preserveBytes)fail(context,cause.path,`${cause.expected}; preserveBytes: true is required for stored outliers`,cause);
    throw cause;
  }
  const output=transformEnums(doc,{...rule,$defs:schema.$defs},{mode:'encode',...(value instanceof Song?{catalog:enumCatalogs(value,doc)}:{})});
  return format==='json'?JSON.stringify(output,null,2)+'\n':formatObjectYaml(output,{...rule,$defs:schema.$defs},{compact,comments,...(comments?{fieldComments:fxComments(value)}:{})});
}
