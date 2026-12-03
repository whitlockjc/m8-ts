import {fileFormat, writeText} from './file-format';
import type {BinaryFormatOptions, TextWriteOptions, FileWriteOptions} from './file-format';
import {Song, checkSongWriteInput, grooveSelectorOf} from './models';
import {songLayouts, songBaselines} from '../generated/song-encoding';
import {scaleRecords} from '../generated/scale-encoding';
import {songFileEncodingOf, songDirectoryEncodingOf} from './song-encoding';
import {catalogs} from './values';
import {instrumentLayouts} from '../generated/instrument-encoding';
import {instrumentEncodingOf, parameterEncodingOf, hasEmptySongName} from './instrument-encoding';
import {Instrument, checkInstrumentWriteInput, hypersynthStoredValues} from './models';
import {themeLayouts} from '../generated/theme-encoding';
import {themeEncodingOf} from './theme-encoding';
import {Scale, scaleWriteState, Theme, themeWriteState} from './models';
import {scaleLayouts} from '../generated/scale-encoding';
import {scaleEncodingOf} from './scale-encoding';
import {scaleName} from './scale';
import {validationAt, validationError, M8ValidationError} from './validation';

/** Encode a Scale as binary bytes (default) or explicitly selected JSON/YAML text.
 * @category File Operations
 * @param scale - A genuine Scale instance, standalone, embedded, or programmatically created.
 * @param options - m8 (default), json, or yaml. Text output preserves current encoded bytes by default; preserveBytes: false requires authoring-valid semantic data.
 * @returns Independent Uint8Array binary bytes or a text string. Does not modify the Scale, its provenance, or the filesystem.
 * @throws {@link M8ValidationError} for an invalid instance, unsupported writer layout, or unencodable content. Paths identify the scale or its field.
 * @remarks Unchanged loaded files round-trip byte-for-byte. Copies preserve private encoding information,
 * including name padding, independently of public metadata. Stored numeric outliers are not normalized.
 * New files use the reviewed schema-specific default fixture. Changed names use zero padding.
 * A null name requires preserved original name bytes. No schema or firmware conversion occurs.
 * @example
 * const bytes = writeScale(new Scale({name: 'CUSTOM', tune: 442}));
 */
export function writeScale(scale: Scale, options?: BinaryFormatOptions): Uint8Array;
export function writeScale(scale: Scale, options: TextWriteOptions): string;
export function writeScale(scale: Scale, options: FileWriteOptions): Uint8Array | string;
export function writeScale(scale: Scale, options?: FileWriteOptions): Uint8Array | string {
  const {format,preserveBytes,compact,comments}=fileFormat(options,'writeScale');
  return format === 'm8'?writeScaleBinary(scale):writeText(scale,format,preserveBytes,'scale',writeScaleBinary,compact,comments);
}
function writeScaleBinary(scale:Scale):Uint8Array {
  const state=scaleWriteState(scale);
  const layout=scaleLayouts[scale.schema.version as keyof typeof scaleLayouts];
  if(!layout) throw validationError(validationAt('writeScale','scale','schema','version'),'a supported writable Scale schema');
  const seed=scaleEncodingOf(scale);
  const defaults=Uint8Array.from(layout.defaultBytes);
  const body=seed?.body ?? defaults.slice(layout.headerSize);
  const header=seed?.header ?? defaults.slice(0,layout.headerSize);
  if(body.length!==layout.bodySize || header.length!==layout.headerSize)
    throw validationError(validationAt('writeScale','scale'),'encoding bytes matching the selected schema');
  const nameField=layout.fields.find(f=>f.path.length===1 && f.path[0]==='name')!;
  const originalName=seed ? seed.name : scaleName(body.slice(nameField.offset,nameField.offset+nameField.size));
  let name=body.slice(nameField.offset,nameField.offset+nameField.size);
  if(state.name!==originalName) {
    if(typeof state.name!=='string'||state.name.length>nameField.size||!/^[\x01-\x7f]*$/.test(state.name))
      throw validationError(validationAt('writeScale','scale','name'),`ASCII text of at most ${nameField.size} bytes, or an unchanged preserved name`);
    name=new Uint8Array(nameField.size);
    for(let i=0;i<state.name.length;i++)name[i]=state.name.charCodeAt(i);
  }
  const fields: Record<string,unknown>={enabled_notes:state.enabledNotes,
    intervals:state.intervals.map(interval=>({offset:interval.offsetHundredths})),name,tuning_offset:state.tuningOffsetHz};
  const view=new DataView(body.buffer,body.byteOffset,body.byteLength);
  for(const field of layout.fields) {
    let value: unknown=fields;
    for(const part of field.path)value=(value as Record<string|number,unknown>)?.[part];
    const path=validationAt('writeScale','scale',...field.path);
    if(field.type==='bytes') {
      if(!(value instanceof Uint8Array)||value.length!==field.size)throw validationError(path,`${field.size} encoded bytes`);
      body.set(value,field.offset);
    } else {
      if(typeof value!=='number'||!Number.isFinite(value))throw validationError(path,'a finite encodable number');
      if(field.type==='f4') {
        if(!Number.isFinite(Math.fround(value)))throw validationError(path,'a finite 32-bit float');
        view.setFloat32(field.offset,value,field.littleEndian);
      } else {
        const signed=field.type==='s2',bits=field.size*8;
        const min=signed?-(2**(bits-1)):0,max=signed?2**(bits-1)-1:2**bits-1;
        if(!Number.isInteger(value)||value<min||value>max)throw validationError(path,`an integer from ${min} through ${max}`);
        if(field.type==='s2')view.setInt16(field.offset,value,field.littleEndian);
        else if(field.type==='u2')view.setUint16(field.offset,value,field.littleEndian);

      }
    }
  }
  const output=new Uint8Array(layout.headerSize+layout.bodySize);
  output.set(header);output.set(body,layout.headerSize);
  return output;
}


/** Encode a standalone Theme file directly from its current RGB channels.
 * @category File Operations
 * @param theme - A genuine loaded, copied, or programmatically constructed Theme.
 * @param options - Binary by default, or explicit JSON/YAML with optional preserveBytes (default true).
 * @returns Independent binary bytes or JSON/YAML text, without filesystem I/O or object mutation.
 * @throws {@link M8ValidationError} for an invalid instance, unsupported writer schema, or unencodable content.
 * @remarks Text output uses complete semantic data and an optional current-byte snapshot.
 * Semantic-only output requires authoring-valid data; unknown Groove PPQ has no text representation.
 * Uses theme.schema without conversion or a version override. The Kaitai layout
 * determines color order and channel widths. Unchanged reads, copies, and clones round-trip
 * exactly; private encoding is independent of public metadata. New Themes contain all thirteen colors completed by their constructor. HSV editor mode is not stored: writing never converts through HSV.
 */
export function writeTheme(theme:Theme,options?:BinaryFormatOptions):Uint8Array;
export function writeTheme(theme:Theme,options:TextWriteOptions):string;
export function writeTheme(theme:Theme,options:FileWriteOptions):Uint8Array|string;
export function writeTheme(theme:Theme,options?:FileWriteOptions):Uint8Array|string {
  const {format,preserveBytes,compact,comments}=fileFormat(options,'writeTheme');
  return format==='m8'?writeThemeBinary(theme):writeText(theme,format,preserveBytes,'theme',writeThemeBinary,compact,comments);
}
function writeThemeBinary(theme:Theme):Uint8Array {
  const colors = themeWriteState(theme);
  const layout = themeLayouts[theme.schema.version as keyof typeof themeLayouts];
  if (!layout) throw validationError(validationAt('writeTheme','theme','schema','version'), 'a supported writable Theme schema');
  const preserved = themeEncodingOf(theme);
  const output = preserved ?? new Uint8Array(layout.headerSize + layout.bodySize);
  if (output.length !== layout.headerSize + layout.bodySize)
    throw validationError(validationAt('writeTheme','theme'), 'encoding bytes matching the selected schema');
  if (!preserved) output.set(layout.headerBytes);
  for (const field of layout.fields) {
    const [role, channel] = field.path;
    const value = colors[role][channel];
    const max = 2 ** (field.size * 8) - 1;
    if (!Number.isInteger(value) || value < 0 || value > max)
      throw validationError(validationAt('writeTheme','theme',role,channel), `an integer from 0 through ${max}`);
    output[layout.headerSize + field.offset] = value;
  }
  return output;
}

interface InstrumentField {
  readonly path: readonly (string|number)[];
  readonly offset:number; readonly size:number; readonly type:string;
  readonly cases?: Readonly<Record<string,readonly InstrumentField[]>>;
}
function writeInstrumentFields(output:Uint8Array,fields:readonly InstrumentField[],values:unknown,base=0):void {
  for(const field of fields) {
    let value:any=values;
    for(const part of field.path)value=value?.[part];
    // Unknown regions remain in the private seed or reviewed default fixture.
    if(value===undefined) {
      if(String(field.path.at(-1)).startsWith('unknown'))continue;
      throw validationError(validationAt('writeInstrument','instrument',...field.path),'a mapped schema field');
    }
    const offset=base+field.offset;
    if(field.type==='switch') {
      const selected=field.cases?.[value.variant];
      if(!selected)throw validationError(validationAt('writeInstrument','instrument',...field.path),'a supported payload layout');
      output.set(value.seed ?? new Uint8Array(field.size).fill(255),offset);
      writeInstrumentFields(output,selected,value.fields,offset);
    } else if(field.type==='bytes') {
      if(!(value instanceof Uint8Array)||value.length!==field.size)throw validationError(validationAt('writeInstrument','instrument',...field.path),`${field.size} encoded bytes`);
      output.set(value,offset);
    } else {
      if(field.type!=='u1'||!Number.isInteger(value)||value<0||value>255)throw validationError(validationAt('writeInstrument','instrument',...field.path),'an encodable byte');
      output[offset]=value;
    }
  }
}
function asciiName(bytes:Uint8Array):string|null {
  const end=bytes.indexOf(0),content=bytes.slice(0,end<0?undefined:end);
  return content.every(b=>b<128)?String.fromCharCode(...content):null;
}
function instrumentText(value:string|null,original:Uint8Array,terminated:boolean,path:readonly string[]):Uint8Array {
  if(value===asciiName(original))return original;
  const limit=original.length-(terminated?1:0);
  if(typeof value!=='string'||value.length>limit||!/^[\x01-\x7f]*$/.test(value))
    throw validationError(validationAt('writeInstrument','instrument',...path),`ASCII text of at most ${limit} bytes or unchanged preserved text`);
  const output=new Uint8Array(original.length);
  for(let i=0;i<value.length;i++)output[i]=value.charCodeAt(i);
  return output;
}
/** Encode a standalone Instrument file using its schema context.
 * @category File Operations
 * @param instrument - A genuine Instrument, read standalone, embedded in a Song, or constructed programmatically.
 * @param options - Binary by default, or explicit JSON/YAML with optional preserveBytes (default true).
 * @returns Independent binary bytes or JSON/YAML text, without filesystem I/O or object mutation.
 * @throws {@link M8ValidationError} for invalid instances, unsupported instrument types or layouts, or unencodable content.
 * @remarks Text output uses complete semantic data and an optional current-byte snapshot.
 * Semantic-only output requires authoring-valid data; unknown Groove PPQ has no text representation.
 * Supports all Instrument types in schemas 6.0.1 and 6.0.2 only.
 * No conversion occurs. Original unknown bytes and unchanged text padding survive
 * reading, copying, and cloning. New records use reviewed schema-specific fixture
 * defaults. Changed text is zero-padded. The current owned Table and numeric FX
 * bytes are written without command resolution. EQ references are retained.
 * None preserves hidden fields and standalone Table bytes privately; fresh or
 * embedded None output uses the reviewed default standalone Table.
 */
export function writeInstrument(instrument:Instrument,options?:BinaryFormatOptions):Uint8Array;
export function writeInstrument(instrument:Instrument,options:TextWriteOptions):string;
export function writeInstrument(instrument:Instrument,options:FileWriteOptions):Uint8Array|string;
export function writeInstrument(instrument:Instrument,options?:FileWriteOptions):Uint8Array|string {
  const {format,preserveBytes,compact,comments}=fileFormat(options,'writeInstrument');
  return format==='m8'?writeInstrumentBinary(instrument):writeText(instrument,format,preserveBytes,'instrument',writeInstrumentBinary,compact,comments);
}
function writeInstrumentBinary(instrument:Instrument):Uint8Array {
  checkInstrumentWriteInput(instrument);
  const layout=instrumentLayouts[instrument.schema.version as keyof typeof instrumentLayouts]?.[instrument.type];
  if(!layout)throw validationError(validationAt('writeInstrument','instrument','schema','version'),'a supported writable Instrument schema');
  const preserved=instrumentEncodingOf(instrument);
  const output=Uint8Array.from(layout.defaults);
  if(preserved) {
    if(preserved.record.length!==layout.recordSize || preserved.header && preserved.header.length!==layout.headerSize)
      throw validationError(validationAt('writeInstrument','instrument'),'encoding matching the selected schema');
    output.set(preserved.record,layout.headerSize);
    if(preserved.header)output.set(preserved.header);
  }
  const record=output.subarray(layout.headerSize,layout.headerSize+layout.recordSize);
  const field=(path:string)=>layout.fields.find(f=>f.path.join('.')===path)!;
  const name=field('general_settings.name');
  if(instrument.type==='none') {
    // None has no editable components. Preserve stored general fields, opaque
    // body and standalone Table without treating them as authorable controls.
    writeInstrumentFields(record,layout.fields.filter(f=>['general_settings.type','general_settings.name'].includes(f.path.join('.'))),{
      general_settings:{type:layout.typeCode,name:hasEmptySongName(instrument)&&instrument.name===''?new Uint8Array(name.size).fill(255):instrumentText(instrument.name,record.slice(name.offset,name.offset+name.size),false,['name'])},
    });
    if(preserved?.table) {
      if(preserved.table.length!==layout.tableSize)throw validationError(validationAt('writeInstrument','instrument'),'encoding matching the selected schema');
      output.set(preserved.table,layout.headerSize+layout.recordSize);
    }
    return output;
  }
  let params:Record<string,unknown>,samplePath:Uint8Array|undefined;
  let bodyExtra:Record<string,unknown>={};
  if(instrument.type==='sampler') {
    const p=instrument.parameters,path=field('body.sample_path');
    const seed=parameterEncodingOf(p)??new Uint8Array(path.size);
    params={mode_value:p.modeAmount,play_mode:p.playMode.value,slice:p.slice,start:p.start,loop_start:p.loopStart,length:p.length,degrade:p.degrade};
    samplePath=instrumentText(p.samplePath,seed,true,['parameters','samplePath']);
  } else if(instrument.type==='wavsynth') {
    const p=instrument.parameters;
    params={shape:p.shape.value,size:p.size,mult:p.mult,warp:p.warp,scan:p.scan};
  } else if(instrument.type==='macrosynth') {
    const p=instrument.parameters;
    params={shape:p.shape.value,timbre:p.timbre,color:p.color,degrade:p.degrade,redux:p.redux};
  } else if(instrument.type==='fm_synth') {
    const p=instrument.parameters;
    const operators=(select:(operator:typeof p.operators[number])=>unknown)=>
      Object.fromEntries(p.operators.map((operator,index)=>[`operator_${index+1}`,select(operator)]));
    params={algo:p.algorithm.value,
      operator_shapes:operators(o=>o.shape.value),
      operator_ratios:operators(o=>({ratio:o.ratio,ratio_fine:o.ratioFine})),
      operator_levels:operators(o=>({level:o.level,feedback:o.feedback})),
      operator_mod_a:operators(o=>o.modA?.value ?? 0),operator_mod_b:operators(o=>o.modB?.value ?? 0),
      mods:Object.fromEntries(p.modValues.map((value,index)=>[`mod_${index+1}`,value]))};
  } else if(instrument.type==='external') {
    const p=instrument.parameters;
    params={input:p.input.value,port:p.port.value,channel:p.channel,bank:p.bank??255,program_change:p.programChange??255,
      custom_ccs:[p.cca,p.ccb,p.ccc,p.ccd].map(cc=>({cc:cc.cc,value:cc.value??255}))};
  } else if(instrument.type==='midi_out') {
    const p=instrument.parameters;
    const seed=parameterEncodingOf(p)??Uint8Array.from(layout.defaults).slice(layout.headerSize+layout.parameterOffset,layout.headerSize+layout.parameterOffset+layout.parameterSize);
    record.set(seed,layout.parameterOffset);
    params={port:p.port.value,channel:p.channel,bank:p.bank??255,program_change:p.programChange??255,
      custom_ccs:[p.cca,p.ccb,p.ccc,p.ccd,p.cce,p.ccf,p.ccg,p.cch,p.cci,p.ccj].map(cc=>({cc:cc.cc??255,value:cc.value??255}))};
  } else {
    // Preserve both stored chord regions, including mismatches. Public edits
    // already perform the selected-chord synchronization defined by the API.
    const p=hypersynthStoredValues(instrument.parameters);
    const intervals=(values:readonly number[])=>Object.fromEntries(values.map((value,index)=>[`interval_${index+1}`,value]));
    params={current_chord:{index:p.currentChord.index,intervals:intervals(p.currentChord.intervals)},
      scale:p.scaleIndex,shift:p.shift,swarm:p.swarm,width:p.width,subosc:p.subosc};
    bodyExtra={shape:p.shape,chords:p.chords.map(chord=>({enabled_intervals:chord.enabledIntervals,intervals:intervals(chord.intervals)}))};
  }
  const scalar=(v:unknown):number=>typeof v==='boolean'?Number(v):typeof v==='number'?v:(v as {value:number}).value;
  const modTypes=Object.entries(catalogs.modulation_6_0_1_type);
  const modulators=instrument.modulators.map(mod=>({
    type_and_destination:(Number(modTypes.find(([,entry])=>entry.id===mod.type)![0])<<4)|mod.destination.value,amount:mod.amount,
    params:{variant:`type::${mod.type}`,seed:parameterEncodingOf(mod.parameters),
      fields:Object.fromEntries(Object.entries(mod.parameters).map(([key,value])=>[key.replace(/[A-Z]/g,c=>'_'+c.toLowerCase()),value === null && mod.type === 'trig_env' && key === 'source' ? 255 : scalar(value)]))},
  }));
  writeInstrumentFields(record,layout.fields,{
    general_settings:{type:layout.typeCode,name:instrumentText(instrument.name,record.slice(name.offset,name.offset+name.size),false,['name']),
      transpose:scalar(instrument.transpose),table_tic:instrument.tableTick},
    body:{params,...bodyExtra,
      filter:instrument.filter?{type:instrument.filter.type.value,cutoff:instrument.filter.cutoff,resonance:instrument.filter.resonance}:undefined,
      amp:instrument.amplifier?{amp:instrument.amplifier.amount,limit:instrument.amplifier.limit.value,pan:instrument.amplifier.pan}:undefined,
      mixer:instrument.mixer?{dry:instrument.mixer.dry,mod_fx:instrument.mixer.modFx,delay:instrument.mixer.delay,reverb:instrument.mixer.reverb}:undefined,
      eq:instrument.eqIndex??128,modulators,sample_path:samplePath},
  });
  writeInstrumentFields(output,layout.tableFields,{rows:instrument.table.rows.map(row=>({transpose:row.transpose,volume:row.volume??255,
    fx:[row.fx1,row.fx2,row.fx3].map(fx=>({command:fx.command??255,value:fx.value}))}))},layout.headerSize+layout.recordSize);
  return output;
}

/** @internal Compact schema-derived field descriptor. */
interface SongField {
  readonly id:string; readonly offset:number; readonly size:number; readonly count:number;
  readonly repeated:boolean; readonly type:string; readonly fields?:readonly SongField[];
}
function songField(fields:readonly SongField[],id:string):SongField {
  const field=fields.find(f=>f.id===id);if(!field)throw new Error(`Missing Song writer field ${id}`);return field;
}
// API values are projected to storage concepts here; all physical positions,
// sizes, repetitions and primitive encodings come from the schema tree.
function encodeSongFields(output:Uint8Array,fields:readonly SongField[],values:Record<string,unknown>,base:number,path:(string|number)[]=[]):void {
  const view=new DataView(output.buffer,output.byteOffset,output.byteLength);
  for(const field of fields) {
    if(field.type==='preserve')continue;
    const supplied=values[field.id];
    if(supplied===undefined)throw new Error(`Missing Song projection ${[...path,field.id].join('.')}`);
    if(field.repeated && (!Array.isArray(supplied)||supplied.length!==field.count))
      throw validationError(validationAt('writeSong','song',...path,field.id),'the schema-defined collection size');
    for(let index=0;index<field.count;index++) {
      const value=field.repeated?(supplied as unknown[])[index]:supplied;
      const at=base+field.offset+index*field.size,p=[...path,field.id,...(field.repeated?[index]:[])];
      if(field.type==='record') {encodeSongFields(output,field.fields!,value as Record<string,unknown>,at,p);continue;}
      if(field.type==='bytes') {
        if(!(value instanceof Uint8Array)||value.length!==field.size)throw validationError(validationAt('writeSong','song',...p),'bytes matching the schema field width');
        output.set(value,at);continue;
      }
      if(typeof value!=='number')throw validationError(validationAt('writeSong','song',...p),'a numeric stored value');
      if(field.type==='f4') {
        // Keep an unchanged float's exact encoding; do not normalize stored data.
        if(!Object.is(view.getFloat32(at,true),value))view.setFloat32(at,value,true);
      } else {
        const min=field.type==='s2'?-32768:0,max=field.type==='u1'?255:field.type==='s2'?32767:65535;
        if(!Number.isInteger(value)||value<min||value>max)throw validationError(validationAt('writeSong','song',...p),'a value encodable by the schema primitive');
        if(field.type==='u1')view.setUint8(at,value);
        else if(field.type==='u2')view.setUint16(at,value,true);
        else if(field.type==='s2')view.setInt16(at,value,true);
        else throw new Error(`Unsupported Song writer primitive ${field.type}`);
      }
    }
  }
}
function songText(value:string|null,original:Uint8Array,path:string,terminated:boolean):Uint8Array {
  const end=original.indexOf(0),text=original.slice(0,end<0?undefined:end);
  const decoded=text.every(byte=>byte<128)?String.fromCharCode(...text):null;
  if(value===decoded)return original;
  if(value===null||value.length>original.length-Number(terminated)||[...value].some(c=>c.charCodeAt(0)>127||c==='\0'))
    throw validationError(validationAt('writeSong','song',path),'ASCII text fitting the schema field');
  const result=new Uint8Array(original.length);result.set([...value].map(c=>c.charCodeAt(0)));return result;
}
function songComponentBytes(kind:'instruments'|'scales',index:number,encode:()=>Uint8Array):Uint8Array {
  try {return encode();} catch(error) {
    if(!(error instanceof M8ValidationError))throw error;
    const root=kind==='instruments'?'instrument':'scale';
    const path=error.path[0]===root?error.path.slice(1):error.path;
    throw new M8ValidationError('writeSong',['song',kind,index,...path],error.expected,{cause:error});
  }
}
/** Encode a loaded, edited or newly constructed Song using its schema context.
 * @category File Operations
 * @param song - A genuine Song with complete constructor inputs and explicit schema context, or a loaded Song/copy/clone.
 * @param options - Binary by default, or explicit JSON/YAML with optional preserveBytes (default true).
 * @returns Independent binary bytes or JSON/YAML text, without filesystem I/O or object mutation.
 * @throws {@link M8ValidationError} for invalid instances, unsupported schema context,
 * unencodable values or an uninterpreted name without its original encoding.
 * @remarks Text output uses complete semantic data and an optional current-byte snapshot.
 * Semantic-only output requires authoring-valid data; unknown Groove PPQ has no text representation.
 * Supports schemas 6.5.0 and 6.6.2 without conversion. Unchanged files
 * round-trip exactly. Instrument/Scale private encodings follow their owned copies;
 * shared Tables are written once from the Song bank. No playback or label resolution
 * is needed. Inactive mapping remnants are preserved; clearing an active mapping
 * zeroes channel, control, group and index while retaining its source parameter/range.
 * Song-level unknown spans stay with the loaded Song. Changed name/directory text
 * uses zero padding; unchanged text keeps its original bytes. No filesystem writes
 * or mutation of the Song or source bytes occur. Fresh Songs use reviewed schema-specific
 * header/unknown-byte baselines, zero-padded strings and zeroed unused mappings.
 * Known fields always come from the supplied objects. These baselines are library
 * authoring choices, not claims about firmware defaults; copied components retain
 * their own encodings. Writing does not attach source metadata to a fresh Song.
 */
export function writeSong(song:Song,options?:BinaryFormatOptions):Uint8Array;
export function writeSong(song:Song,options:TextWriteOptions):string;
export function writeSong(song:Song,options:FileWriteOptions):Uint8Array|string;
export function writeSong(song:Song,options?:FileWriteOptions):Uint8Array|string {
  const {format,preserveBytes,compact,comments}=fileFormat(options,'writeSong');
  return format==='m8'?writeSongBinary(song):writeText(song,format,preserveBytes,'song',writeSongBinary,compact,comments);
}
function writeSongBinary(song:Song):Uint8Array {
  checkSongWriteInput(song);
  const source=songFileEncodingOf(song);
  if((source && source.schemaVersion!==song.schema.version) || !(song.schema.version in songLayouts))
    throw validationError(validationAt('writeSong','song','schema','version'),'a supported Song schema matching any preserved source');
  const layout=songLayouts[song.schema.version as keyof typeof songLayouts],fields:readonly SongField[]=layout.fields;
  let seed:Uint8Array;
  if(source)seed=source.bytes;
  else {
    if(song.name===null)throw validationError(validationAt('writeSong','song','name'),'an ASCII name for a Song without original name bytes');
    const baseline=songBaselines[song.schema.version as keyof typeof songBaselines];
    seed=new Uint8Array(layout.headerSize+layout.bodySize);
    seed.set(baseline.header);
    for(const span of baseline.preserved)seed.set(span.bytes,span.offset);
  }
  const output=new Uint8Array(seed),base=layout.headerSize;
  const fieldBytes=(field:SongField,start:number=base)=>seed.slice(start+field.offset,start+field.offset+field.size);
  const project=songField(fields,'project_settings'),projectFields=project.fields!;
  const scalar=(v:unknown):number=>typeof v==='boolean'?Number(v):typeof v==='number'?v:(v as {value:number}).value;
  const sends=(v:Song['mixer']['sends'])=>({mod_fx:v.modFx,delay:v.delay,reverb:v.reverb});
  const fx=(row:Song['tables'][number]['rows'][number]|Song['phrases'][number]['rows'][number])=>[row.fx1,row.fx2,row.fx3].map(f=>({command:f.command??255,value:f.value}));
  const trackValues=<T>(tracks:Readonly<Record<number,T>>)=>Array.from({length:8},(_,i)=>tracks[i+1]!);
  const band=(b:Song['eqs'][number]['lowBand'])=>({type_and_mode:b.type.value|(b.mode.value<<5),frequency:b.frequency,gain:Math.round(b.gain*100),q:b.q});
  const eq=(e:Song['eqs'][number])=>({low_band:band(e.lowBand),mid_band:band(e.midBand),high_band:band(e.highBand)});
  const m=song.mixer,input=m.inputs.analog,usb=m.inputs.usb,ef=song.effects,mi=song.midiSettings;
  const mappings=songField(fields,'midi_mappings'),mappingFields=mappings.fields!;
  const values={
    directory:song.directory===songDirectoryEncodingOf(song)?.directory?fieldBytes(songField(fields,'directory')):songText(song.directory,fieldBytes(songField(fields,'directory')),'directory',true),
    project_settings:{transpose:song.transpose,tempo:song.tempo,
      live_quantize:song.liveQuantize.mode==='chain_length'?0:song.liveQuantize.steps,
      name:songText(song.name,fieldBytes(songField(projectFields,'name'),base+project.offset),'name',false),
      scale:(song.key.value<<4)|song.scaleIndex,groove:song.groove,
      midi_settings:{sync_settings:{sync_in_clock:scalar(mi.syncIn.clock),sync_in_transport:mi.syncIn.transport.value,
        sync_out_clock:scalar(mi.syncOut.clock),sync_out_transport:mi.syncOut.transport.value},
        record_note_channel:mi.recording.noteChannel,record_velocity:scalar(mi.recording.velocity),record_delay_kill:mi.recording.delayKill.value,
        control_map_channel:mi.controlMapChannel.value,song_row_cue_channel:mi.songRowCueChannel,
        track_midi_input_channels:trackValues(mi.input.tracks).map(t=>t.channel),
        track_midi_input_instruments:trackValues(mi.input.tracks).map(t=>t.instrument),
        program_change:scalar(mi.input.programChange),mode:mi.input.mode.value}},
    mixer:{mix:m.mix,limiter:m.limiter.amount,track_volumes:trackValues(m.tracks).map(t=>t.volume),sends:sends(m.sends),
      analog_input_volume:input.volume,analog_dual_mono_input_volume:input.dualMonoVolume??255,usb_input_volume:usb.volume,
      analog_input_sends:sends(input.sends),analog_dual_mono_input_sends:sends(input.dualMonoSends),usb_input_sends:sends(usb.sends),
      dj_filter:m.djFilter.cutoff,dj_filter_resonance:m.djFilter.resonance,dj_filter_type:m.djFilter.type.value,
      limiter_attack:m.limiter.attack,limiter_release:m.limiter.release,soft_clip:scalar(m.softClip),ott:m.ott.amount},
    grooves:song.grooves.map(g=>({steps:g.steps.map(v=>v??255)})),groove_ppqs:song.grooves.map(grooveSelectorOf),
    rows:song.rows.map(r=>({tracks:trackValues(r.tracks).map(t=>t.chain??255)})),
    bookmarks:song.rows.map(r=>({track_mask:trackValues(r.tracks).reduce((mask,t,i)=>mask|(Number(t.bookmarked)<<i),0)})),
    row_bookmark_colors:song.rows.map(r=>({color:r.bookmarkColor?.value})),
    chains:song.chains.map(c=>({rows:c.rows.map(r=>({phrase:r.phrase??255,transpose:r.transpose}))})),
    phrases:song.phrases.map(p=>({steps:p.rows.map(r=>({note:r.note?.value ?? 255,volume:r.volume??255,instrument:r.instrument??255,fx:fx(r)}))})),
    tables:song.tables.map(t=>({rows:t.rows.map(r=>({transpose:r.transpose,volume:r.volume??255,fx:fx(r)}))})),
    instruments:song.instruments.map((i,index)=>{const l=instrumentLayouts[i.schema.version as keyof typeof instrumentLayouts][i.type];return songComponentBytes('instruments',index,()=>writeInstrument(i)).slice(l.headerSize,l.headerSize+l.recordSize);}),
    scales:song.scales.map((s,index)=>{const l=scaleRecords[`scale:${s.schema.version}` as keyof typeof scaleRecords];return songComponentBytes('scales',index,()=>writeScale(s)).slice(l.offset,l.offset+l.size);}),
    effects_and_scope:{mod_fx:{depth:ef.modFx.depth,frequency:ef.modFx.frequency,width:ef.modFx.width,reverb_send:ef.modFx.reverbSend},
      delay:{time_left:ef.delay.timeLeft,time_right:ef.delay.timeRight,feedback:ef.delay.feedback,width:ef.delay.width,reverb_send:ef.delay.reverbSend},
      reverb:{room_size:ef.reverb.roomSize,decay:ef.reverb.decay,depth:ef.reverb.depth,frequency:ef.reverb.frequency,width:ef.reverb.width,shimmer:ef.reverb.shimmer},
      mix_limiter_scope:{ott_time:m.ott.time,ott_color:m.ott.color},mod_fx_type:ef.modFx.type.value},
    eqs:{instrument:song.eqs.map(eq),mix:eq(m.eq),mod_fx:eq(ef.modFx.eq),delay:eq(ef.delay.eq),reverb:eq(ef.reverb.eq)},
    midi_mappings:song.midiMappings.map((mapping,index)=>{
      if(mapping) {const d=mapping.destination;return {channel:mapping.channel.value,control_number:mapping.control.value,
        destination_type:d.group.value,destination_index:d.index,destination_parameter:d.parameter.value,minimum_value:mapping.range.minimum,maximum_value:mapping.range.maximum};}
      const start=base+mappings.offset+index*mappings.size;
      const stored=Object.fromEntries(mappingFields.map(f=>[f.id,seed[start+f.offset]!]));
      // M8 replacement fixtures zero these four fields and retain parameter/range.
      return stored.channel===0?stored:{...stored,channel:0,control_number:0,destination_type:0,destination_index:0};
    }),
  };
  encodeSongFields(output,fields,values,base);
  return output;
}
