import {fileFormat, readText, readAnyText} from './file-format';
import type {BinaryFormatOptions, TextReadOptions, FileReadOptions} from './file-format';
import {captureSongDirectory, captureSongFile} from './song-encoding';
import {songDirectories} from '../generated/song-directory';
import {captureInstrumentEncoding, captureParameterEncoding} from './instrument-encoding';
import {instrumentLayouts, instrumentPreservation} from '../generated/instrument-encoding';
import {captureThemeEncoding} from './theme-encoding';
import {scaleRecords} from '../generated/scale-encoding';
import {captureScaleEncoding} from './scale-encoding';
import {instrumentRecords} from '../generated/instrument-records';
import {parseM8, M8ReadError} from './parser';
import {M8ValidationError} from './validation';
import {validateByteInput} from './reader-input';
import type {ParsedM8File} from './parser';
import {songView, createInstrument} from './song';
import {scaleView} from './scale';
import {themeView} from './theme';
import {Song, Scale, Theme, clearTextImportInstrumentSources, songFromValues, grooveFromValues, instrumentFromValues, scaleFromValues, themeFromValues} from './models';
import type {M8File, AnyInstrument, FileKind, ThemeOptions} from './models';
function instrumentSource(parsed: ParsedM8File, index = 0) {
  const layout = instrumentRecords[`${parsed.kind}:${parsed.schemaVersion}` as keyof typeof instrumentRecords];
  if (!layout || index < 0 || index >= layout.count) throw new Error('Missing instrument record layout');
  const start = layout.offset + index * layout.size;
  return {schemaVersion: layout.schemaVersion, source: {bytes: parsed.bytes.slice(start, start + layout.size)}};
}
function preserveInstrument<T extends import('./models').AnyInstrument>(parsed:ParsedM8File,instrument:T,index=0):T {
  const source=instrumentSource(parsed,index);
  captureInstrumentEncoding(instrument,source.source.bytes,parsed.kind==='instrument'?parsed.bytes.slice(0,instrumentRecords[`instrument:${parsed.schemaVersion}` as keyof typeof instrumentRecords].offset):undefined);
  if(instrument.type==='none' && parsed.kind==='instrument') {
    const layout=instrumentLayouts[instrument.schema.version as keyof typeof instrumentLayouts].none;
    const start=layout.headerSize+layout.recordSize;
    captureInstrumentEncoding(instrument,source.source.bytes,parsed.bytes.slice(0,layout.headerSize),parsed.bytes.slice(start,start+layout.tableSize));
  }
  if(instrument.type==='sampler') {
    const layout=instrumentLayouts[instrument.schema.version as keyof typeof instrumentLayouts].sampler;
    for(const field of layout.fields) {
      if(field.path.join('.')==='body.sample_path')captureParameterEncoding(instrument.parameters,source.source.bytes.slice(field.offset,field.offset+field.size));

    }
  }
  if(instrument.type==='midi_out') {
    const layout=instrumentLayouts[instrument.schema.version as keyof typeof instrumentLayouts].midi_out;
    captureParameterEncoding(instrument.parameters,source.source.bytes.slice(layout.parameterOffset,layout.parameterOffset+layout.parameterSize));
  }
  if(instrument.type!=='none') {
    const slots=instrumentPreservation[instrument.schema.version as keyof typeof instrumentPreservation][instrument.type];
    for(let i=0;i<slots.count;i++) {
      const start=slots.offset+i*slots.size+slots.payloadOffset;
      captureParameterEncoding(instrument.modulators[i]!.parameters,source.source.bytes.slice(start,start+slots.payloadSize));
    }
  }
  return instrument;
}
function scaleSource<T extends {name:string|null}>(parsed:ParsedM8File,value:T,index=0):T {
  const layout=scaleRecords[`${parsed.kind}:${parsed.schemaVersion}` as keyof typeof scaleRecords];
  const start=layout.offset+index*layout.size;
  return captureScaleEncoding(value,parsed.bytes.slice(start,start+layout.size),value.name,
    parsed.kind==='scale'?parsed.bytes.slice(0,layout.offset):undefined);
}
function adapt(parsed: ParsedM8File, songProvenance: 'binary' | 'text' = 'binary'): M8File {
  const metadata = {schemaVersion: parsed.schemaVersion, compatibleFirmware: parsed.compatibleFirmware, source: {bytes: parsed.bytes}};
  switch (parsed.kind) {
    case 'song': {
      const {type: _type, project, eqs, mixer, effects, ...content} = songView(parsed);
      const {scale, midi, ...settings} = project;
      const song=songFromValues({...content, ...settings, directory:parsed.data.directory.path, midiSettings:midi, scaleIndex:scale.index, key:scale.key.value,
        instruments: content.instruments.map((instrument, index) => preserveInstrument(parsed,instrumentFromValues(instrument, instrumentSource(parsed, index)),index)),
        grooves: content.grooves.map((groove,index)=>grooveFromValues(groove,parsed.data.groovePpqs[index])),
        scales: content.scales.map((scale,index)=>scaleSource(parsed,scale,index)),
        eqs: eqs.instrument,
        mixer: {...mixer, eq: eqs.mix},
        effects: {
          modFx: {...effects.modFx, eq: eqs.modFx},
          delay: {...effects.delay, eq: eqs.delay},
          reverb: {...effects.reverb, eq: eqs.reverb},
        },
      }, songProvenance==='binary'?metadata:undefined, {schemaVersion:parsed.schemaVersion});
      if(songProvenance==='text')clearTextImportInstrumentSources(song);
      const layout=songDirectories[parsed.schemaVersion as keyof typeof songDirectories];
      captureSongDirectory(song,parsed.data.directory.path,parsed.bytes.slice(layout.offset,layout.offset+layout.size));
      return captureSongFile(song,parsed.bytes,parsed.schemaVersion);
    }
    case 'instrument': return preserveInstrument(parsed,instrumentFromValues(createInstrument({schemaVersion: parsed.schemaVersion, instrument: parsed.data.instrument, table: parsed.data.table}), instrumentSource(parsed)));
    case 'scale': return scaleFromValues(scaleSource(parsed,scaleView(parsed)), metadata);
    case 'theme': return captureThemeEncoding(themeFromValues(Object.fromEntries(Object.entries(themeView(parsed).colors).map(([key, c]) => [key, {r: c.r, g: c.g, b: c.b}])) as unknown as ThemeOptions, metadata), parsed.bytes);
  }
}
// Parsing has already established the schema layout. Only deliberate domain
// validation failures are file-read failures here; programming errors propagate.
function adaptForRead(parsed: ParsedM8File, songProvenance: 'binary' | 'text' = 'binary'): M8File {
  try { return adapt(parsed,songProvenance); }
  catch (cause) {
    if (cause instanceof M8ValidationError) {
      throw new M8ReadError('INVALID_FILE', 'Decoded file values cannot be represented by the domain API', {cause});
    }
    throw cause;
  }
}
/** Read a supported binary file or explicitly selected JSON/YAML document into its domain class.
 * @category File Operations
 * @param input - Uint8Array or Buffer for m8; string for json or yaml.
 * @param options - Explicit format selection; binary is the default.
 * @returns Song, a concrete Instrument, Scale or Theme. Use instanceof to narrow.
 * @throws {@link M8ReadError} for malformed, unsupported or ambiguous input, trailing bytes, or decoded values the domain API cannot represent.
 * @throws {@link M8ValidationError} for invalid input types, options, document data or preservation snapshots.
 * @remarks Schema parsing remains available through parseM8 even when domain adaptation rejects a decoded value. Internal programming errors propagate unchanged. No firmware conversion is performed. Editing support is defined by each domain class.
 */
export function readM8(input:Uint8Array,options?:BinaryFormatOptions):M8File;
export function readM8(input:string,options:TextReadOptions):M8File;
/** Read a binary file or route a text document by its kind.
 * @typeParam T - Options select the input representation.
 * @param input - Bytes for m8, text for json or yaml.
 * @param options - Explicit format selection.
 * @returns The matching domain class.
 */
export function readM8<T extends FileReadOptions>(input:T extends TextReadOptions?string:Uint8Array,options:T & Record<Exclude<keyof T,keyof FileReadOptions>,never>):M8File;
export function readM8(input:Uint8Array|string,options?:FileReadOptions):M8File {
  const {format}=fileFormat(options,'readM8');
  if(format!=='m8')return readAnyText(input,format,bytes=>adaptForRead(parseM8(bytes),'text')) as M8File;
  validateByteInput(input,'readM8.input');return adaptForRead(parseM8(input as Uint8Array));
}
function readKind(input: Uint8Array, kind: FileKind, songProvenance: 'binary' | 'text' = 'binary'): M8File {
  const reader = {song:'readSong', instrument:'readInstrument', scale:'readScale', theme:'readTheme'}[kind];
  validateByteInput(input, `${reader}.input`);
  const parsed = parseM8(input);
  if (parsed.kind !== kind) throw new M8ReadError('WRONG_FILE_KIND', `Expected ${kind} file, received ${parsed.kind}`);
  return adaptForRead(parsed,songProvenance);
}
/** Read Song binary bytes (default) or explicitly selected JSON/YAML text.
 * @category File Operations
 * @param input - Uint8Array or Buffer for m8; string for json or yaml.
 * @param options - Explicit format selection, without conversion or target override.
 * @returns An independent Song. Binary reads retain source metadata; text imports preserve private encoding without fabricated provenance.
 * @throws {@link M8ReadError} for malformed binary bytes or text syntax, unsupported binary layouts, or a wrong binary file kind.
 * @throws {@link M8ValidationError} for invalid input types, options, document data or preservation snapshots.
 * @remarks Text documents supply their exact schemaVersion and complete data. See the JSON and YAML Files guide for preservation rules.
 */
export function readSong(input:Uint8Array,options?:BinaryFormatOptions):Song;
export function readSong(input:string,options:TextReadOptions):Song;
/** Read with a dynamically selected format.
 * @typeParam T - Options determine whether input is bytes or text.
 * @param input - Bytes for m8, text for json or yaml.
 * @param options - Explicit format selection.
 * @returns An independent Song.
 */
export function readSong<T extends FileReadOptions>(input:T extends TextReadOptions?string:Uint8Array,options:T & Record<Exclude<keyof T,keyof FileReadOptions>,never>):Song;
export function readSong(input:Uint8Array|string,options?:FileReadOptions):Song {
  const {format}=fileFormat(options,'readSong');
  const binary=(bytes:Uint8Array)=>readKind(bytes,'song',format==='m8'?'binary':'text') as Song;
  return format==='m8'?binary(input as Uint8Array):readText(input,format,'song',binary);
}
/** Read Instrument binary bytes (default) or explicitly selected JSON/YAML text.
 * @category File Operations
 * @param input - Uint8Array or Buffer for m8; string for json or yaml.
 * @param options - Explicit format selection, without conversion or target override.
 * @returns An independent Instrument. Binary reads retain source metadata; text imports preserve private encoding without fabricated provenance.
 * @throws {@link M8ReadError} for malformed binary bytes or text syntax, unsupported binary layouts, or a wrong binary file kind.
 * @throws {@link M8ValidationError} for invalid input types, options, document data or preservation snapshots.
 * @remarks Text documents supply their exact schemaVersion and complete data. See the JSON and YAML Files guide for preservation rules.
 */
export function readInstrument(input:Uint8Array,options?:BinaryFormatOptions):AnyInstrument;
export function readInstrument(input:string,options:TextReadOptions):AnyInstrument;
/** Read with a dynamically selected format.
 * @typeParam T - Options determine whether input is bytes or text.
 * @param input - Bytes for m8, text for json or yaml.
 * @param options - Explicit format selection.
 * @returns An independent AnyInstrument.
 */
export function readInstrument<T extends FileReadOptions>(input:T extends TextReadOptions?string:Uint8Array,options:T & Record<Exclude<keyof T,keyof FileReadOptions>,never>):AnyInstrument;
export function readInstrument(input:Uint8Array|string,options?:FileReadOptions):AnyInstrument {
  const {format}=fileFormat(options,'readInstrument');
  const binary=(bytes:Uint8Array)=>readKind(bytes,'instrument') as AnyInstrument;
  return format==='m8'?binary(input as Uint8Array):readText(input,format,'instrument',binary);
}
/** Read a Scale from binary bytes (default) or explicitly selected JSON/YAML text.
 * @category File Operations
 * @param input - Uint8Array for m8; string for json or yaml.
 * @param options - Explicit text format, or optional binary format. No conversion or target override.
 * @returns An independent Scale. Text preservation retains private encoding without fabricating source metadata.
 * @throws {@link M8ReadError} for malformed binary or text syntax, with the underlying cause.
 * @throws {@link M8ValidationError} for wrong inputs/options, incomplete or invalid document fields, or invalid preservation bytes. Paths identify document properties and indices.
 * @remarks Complete text documents use object format 1 and an exact schemaVersion.
 * Unchanged preserved fields retain stored outliers; changed fields pass authoring validation.
 * Missing fields do not request constructor defaults. Duplicate keys, unsafe YAML tags and cycles are rejected.
 */
export function readScale(input: Uint8Array, options?: BinaryFormatOptions): Scale;
export function readScale(input: string, options: TextReadOptions): Scale;
/** Read a Scale when the format is selected dynamically.
 * @typeParam T - Selected format options; each format determines its input type.
 * @param input - Bytes for m8, text for json or yaml.
 * @param options - The selected format.
 * @returns An independently owned Scale.
 */
export function readScale<T extends FileReadOptions>(input: T extends TextReadOptions ? string : Uint8Array, options: T & Record<Exclude<keyof T, keyof FileReadOptions>, never>): Scale;
export function readScale(input: Uint8Array | string, options?: FileReadOptions): Scale {
  const {format}=fileFormat(options,'readScale');
  const binary=(bytes:Uint8Array)=>readKind(bytes,'scale') as Scale;
  return format === 'm8'?binary(input as Uint8Array):readText(input,format,'scale',binary);
}
/** Read Theme binary bytes (default) or explicitly selected JSON/YAML text.
 * @category File Operations
 * @param input - Uint8Array or Buffer for m8; string for json or yaml.
 * @param options - Explicit format selection, without conversion or target override.
 * @returns An independent Theme. Binary reads retain source metadata; text imports preserve private encoding without fabricated provenance.
 * @throws {@link M8ReadError} for malformed binary bytes or text syntax, unsupported binary layouts, or a wrong binary file kind.
 * @throws {@link M8ValidationError} for invalid input types, options, document data or preservation snapshots.
 * @remarks Text documents supply their exact schemaVersion and complete data. See the JSON and YAML Files guide for preservation rules.
 */
export function readTheme(input:Uint8Array,options?:BinaryFormatOptions):Theme;
export function readTheme(input:string,options:TextReadOptions):Theme;
/** Read with a dynamically selected format.
 * @typeParam T - Options determine whether input is bytes or text.
 * @param input - Bytes for m8, text for json or yaml.
 * @param options - Explicit format selection.
 * @returns An independent Theme.
 */
export function readTheme<T extends FileReadOptions>(input:T extends TextReadOptions?string:Uint8Array,options:T & Record<Exclude<keyof T,keyof FileReadOptions>,never>):Theme;
export function readTheme(input:Uint8Array|string,options?:FileReadOptions):Theme {
  const {format}=fileFormat(options,'readTheme');
  const binary=(bytes:Uint8Array)=>readKind(bytes,'theme') as Theme;
  return format==='m8'?binary(input as Uint8Array):readText(input,format,'theme',binary);
}
