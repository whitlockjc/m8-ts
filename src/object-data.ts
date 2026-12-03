// Private semantic projection and editing. Schemas choose fields; domain APIs
// provide validation, ownership, replacement side effects and lossless copying.
import * as m from './models';
declare function require(id:string):unknown;
const {decimalValue}=require('../../generated/object-decimal.js') as {decimalValue(value:unknown,rule:Rule):unknown};
import {catalogs} from './values';
import {instrumentEncodingOf,markEmptySongName} from './instrument-encoding';
import {instrumentLayouts} from '../generated/instrument-encoding';
import {childSchema, selectSchema} from './schema-context';
import {M8ValidationError} from './validation';
import type {ValidationPath} from './validation';
import type {SchemaOptions} from './schema-context';
export type FileObject = m.Scale | m.Theme | m.Song | m.Instrument;
export type FileKind = 'scale'|'theme'|'song'|'instrument';
export type Rule = {$ref?:string; type?:string|string[]; const?:unknown; enum?:unknown[]; oneOf?:Rule[]; anyOf?:Rule[]; properties?:Record<string,Rule>; items?:Rule; 'x-enum-labels'?:Record<string,string>; 'x-m8-enum'?:{numeric:Rule;labels:Record<string,string>;context?:string}};
export type Definitions = Record<string,Rule>;
// Dynamic records are confined to this schema-directed boundary, not public API types.
type RecordValue = Record<string,any>;
const instrumentClasses={wavsynth:m.Wavsynth,macrosynth:m.Macrosynth,sampler:m.Sampler,midi_out:m.MIDIOut,fm_synth:m.FMSynth,hypersynth:m.Hypersynth,external:m.External,none:m.None};
const parameterClasses={ahd_env:m.AHDEnvelopeParameters,adsr_env:m.ADSREnvelopeParameters,drum_env:m.DrumEnvelopeParameters,lfo:m.LFOParameters,trig_env:m.TriggerEnvelopeParameters,tracking:m.TrackingParameters};
function code(catalog:Record<string,{id:string}>,id:string):number {
  const match=Object.entries(catalog).find(([,entry])=>entry.id===id);
  if(!match)throw new Error(`Missing schema discriminator ${id}`);
  return Number(match[0]);
}
function memberValue(owner:any,key:string):any {return owner instanceof m.Chord && key==='intervals'?Array.from(owner):owner[key];}
function scalar(value:any,parent?:any,key?:string):any {
  if(key==='type' && parent instanceof m.Instrument)return code(catalogs.instrument_6_0_2_type,parent.type);
  if(key==='type' && parent instanceof m.Modulator)return code(catalogs.modulation_6_0_1_type,parent.type);
  if(value && typeof value==='object' && ('known' in value || value.kind==='unknown'))return value.value;
  return value;
}
function deref(rule:Rule,defs:Definitions):Rule {return rule.$ref?deref(defs[rule.$ref.split('/').at(-1)!]!,defs):rule;}
export function branch(rule:Rule,value:any,defs:Definitions):Rule {
  rule=deref(rule,defs);
  if(rule['x-m8-enum'])return rule['x-m8-enum']!.numeric;
  const alternatives=rule.oneOf??rule.anyOf;
  if(!alternatives)return rule;
  const selected=alternatives.find(r=>{
    r=deref(r,defs);
    if(r.type==='null')return value===null;
    if(r.type==='object')return value!==null && typeof value==='object' && Object.entries(r.properties!).every(([key,field])=>(field['x-m8-enum']?.numeric.const??field.const)===undefined || scalar(memberValue(value,key),value,key)===(field['x-m8-enum']?.numeric.const??field.const));
    return value!==null;
  });
  if(!selected)throw new Error('No schema branch for semantic object');
  return branch(selected,value,defs);
}
export function project(value:any,rule:Rule,defs:Definitions,path:ValidationPath=['data'],context='ObjectFormat',displayPrecision=false):any {
  rule=branch(rule,value,defs);
  if(rule.type==='object')return Object.fromEntries(Object.entries(rule.properties!).map(([key,child])=>{
    const member=memberValue(value,key),at=[...path,key];
    if(value instanceof m.Groove && key==='ppq' && member===undefined)throw new M8ValidationError(context,at,'a known PPQ resolution for JSON/YAML; binary output can preserve an unknown stored selector');
    return [key,project(scalar(member,value,key),child,defs,at,context,displayPrecision)];
  }));
  if(rule.type==='array')return value.map((item:any,i:number)=>project(item,rule.items!,defs,[...path,i],context,displayPrecision));
  return displayPrecision?decimalValue(scalar(value),rule):scalar(value);
}
function withPath<T>(context:string,path:ValidationPath,fn:()=>T):T {
  try {return fn();}catch(cause){
    if(cause instanceof M8ValidationError){if(cause.context===context)throw cause;throw new M8ValidationError(context,path,cause.expected,{cause});}
    throw cause;
  }
}
function modOptions(value:RecordValue,context:string,path:ValidationPath):m.InstrumentModulatorOptions {
  const id=(catalogs.modulation_6_0_1_type as Record<number,{id:string}>)[value.type]?.id;
  const C=parameterClasses[id as keyof typeof parameterClasses];
  if(!C)throw new M8ValidationError(context,[...path,'type'],'a supported modulator type');
  return {destination:value.destination,amount:value.amount,
    parameters:(()=>{try{return new (C as new(v:any)=>NonNullable<m.InstrumentModulatorOptions['parameters']>)(value.parameters);}catch(cause){if(cause instanceof M8ValidationError)throw new M8ValidationError(context,[...path,'parameters',...cause.path],cause.expected,{cause});throw cause;}})()};
}
function makeInstrument(data:RecordValue,schema:SchemaOptions,context:string,path:ValidationPath=[],embedded=false):m.AnyInstrument {
  const id=(catalogs.instrument_6_0_2_type as Record<number,{id:string}>)[data.type]?.id;
  const C=instrumentClasses[id as keyof typeof instrumentClasses];
  if(!C)throw new M8ValidationError(context,[...path,'type'],'a supported instrument type');
  const {type,...values}=data;
  if(id!=='none')values.modulators=data.modulators.map((v:RecordValue,i:number)=>modOptions(v,context,[...path,'modulators',i]));
  try {
    const value=new (C as new(v:any,s:SchemaOptions)=>m.AnyInstrument)(values,schema);
    if(embedded && value instanceof m.None && value.name==='')markEmptySongName(value);
    return value;
  }
  catch(cause){if(cause instanceof M8ValidationError)throw new M8ValidationError(context,[...path,...cause.path],cause.expected,{cause});throw cause;}
}
export function construct(kind:FileKind,data:RecordValue,version:string,context:string):FileObject {
  const schema={schemaVersion:version};
  try {
    if(kind==='instrument')return makeInstrument(data,schema,context,['data']);
    if(kind==='scale')return new m.Scale(data,schema);
    if(kind==='theme')return new m.Theme(data,schema);
    const instrumentSchema=childSchema(selectSchema('song',schema,'Song'),'instrument');
    return new m.Song({...data,instruments:data.instruments.map((v:RecordValue,i:number)=>makeInstrument(v,instrumentSchema,context,['data','instruments',i],true))},schema);
  }catch(cause){if(cause instanceof M8ValidationError && cause.context!==context)throw new M8ValidationError(context,['data',...cause.path],cause.expected,{cause});throw cause;}
}
export function copy(value:FileObject):FileObject {
  if(value instanceof m.Scale)return new m.Scale(value);
  if(value instanceof m.Theme)return new m.Theme(value);
  if(value instanceof m.Song){const result=new m.Song(value);m.clearTextImportInstrumentSources(result);return result;}
  return new (value.constructor as new(v:m.Instrument)=>m.Instrument)(value);
}
function same(a:any,b:any):boolean {return JSON.stringify(a)===JSON.stringify(b);}
function assign(owner:any,key:string,value:any,context:string,path:ValidationPath):void {
  withPath(context,path,()=>{
    const actions:Record<string,string>={enabled:'',bookmarked:'Bookmark',clock:'Clock',velocity:'Velocity',programChange:'ProgramChange',softClip:'SoftClip'};
    if(owner instanceof m.None && key==='name') {
      const layout=instrumentLayouts[owner.schema.version as keyof typeof instrumentLayouts].none;
      const field=layout.fields.find(f=>f.path.join('.')==='general_settings.name')!;
      const bytes=instrumentEncodingOf(owner)?.record.slice(field.offset,field.offset+field.size);
      m.reconstructNoneName(owner,value);
      if(value==='' && bytes?.every(b=>b===255))markEmptySongName(owner);
    } else if(key in actions && typeof owner['enable'+actions[key]]==='function') {
      if(typeof value!=='boolean')throw new M8ValidationError(context,path,'a boolean for an edited flag');
      owner[(value?'enable':'disable')+actions[key]]();
    } else if(owner instanceof m.Groove && key==='ppq') {
      if(typeof value!=='number')throw new M8ValidationError(context,path,'a known numeric PPQ value');
      owner.setPPQ(value);
    }
    else if(!Reflect.set(owner,key,value))throw new M8ValidationError(context,path,'an editable property');
  });
}
// Accept either the exact snapshot projection or its display-precision projection.
// Never round user input: a different submitted number still follows validated editing.
function matches(target:any,data:any,rule:Rule,defs:Definitions,path:ValidationPath,context:string):boolean {
  return same(project(target,rule,defs,path,context),data) ||
    same(project(target,rule,defs,path,context,true),data);
}
/** Apply only changes to a detached copy, leaving preserved outliers untouched. */
export function edit(target:any,data:any,rule:Rule,defs:Definitions,context:string,path:ValidationPath=['data'],options:{deferMIDIMappings?:boolean}={}):void {
  if(matches(target,data,rule,defs,path,context))return;
  rule=branch(rule,data,defs);
  if(rule.type!=='object')throw new M8ValidationError(context,path,'a compatible object shape');
  for(const [key,childRule] of Object.entries(rule.properties!)) {
    if(options.deferMIDIMappings && target instanceof m.Song && key==='midiMappings')continue;
    const next=data[key],current=memberValue(target,key),childPath=[...path,key];
    if(matches(scalar(current,target,key),next,childRule,defs,childPath,context))continue;
    if(key==='type' && (target instanceof m.Instrument || target instanceof m.Modulator))
      throw new M8ValidationError(context,childPath,'the same type as the preserved object; use a semantic-only document to construct another type');
    if(target instanceof m.Song && key==='instruments') {
      next.forEach((v:RecordValue,i:number)=>{
        const old=target.instruments[i]!;
        if(scalar(old.type,old,'type')!==v.type) {
          const table=target.tables[i]!;
          withPath(context,[...childPath,i],()=>target.setInstrument(i,makeInstrument(v,childSchema(target.schema,'instrument'),context,[...childPath,i],true)));
          target.setTable(i,table); // Embedded documents source Tables exclusively from the Song bank.
        }
        else edit(old,v,deref(childRule,defs).items!,defs,context,[...childPath,i]);
      });continue;
    }
    if(target instanceof m.Instrument && key==='modulators') {
      next.forEach((v:RecordValue,i:number)=>{
        const old=target.modulators![i]!;
        if(scalar(old.type,old,'type')!==v.type)withPath(context,[...childPath,i],()=>{
          const options=modOptions(v,context,[...childPath,i]);target.setModulator(i,options.destination!,options.amount!,options.parameters!);
        });
        else edit(old,v,deref(childRule,defs).items!,defs,context,[...childPath,i]);
      });continue;
    }
    if(target instanceof m.Song && key==='midiMappings') {
      const items=deref(childRule,defs).items!;
      const changed=next.map((v:any,i:number)=>same(project(target.midiMappings[i],items,defs),v)?-1:i).filter((i:number)=>i>=0);
      // Check final destinations before staging: a later range-only edit must not
      // reinstall a destination newly claimed by an earlier changed mapping.
      for(const i of changed) {
        const previous=project(target.midiMappings[i],items,defs);
        if(next[i] && !same(previous?.destination,next[i].destination) && next.some((v:any,j:number)=>j!==i && v && same(v.destination,next[i].destination)))
          throw new M8ValidationError(context,[...childPath,i,'destination'],'a destination not assigned to another mapping');
      }
      const old=new Map<number,m.MIDIMapping|null>(changed.map((i:number)=>[i,target.midiMappings[i]]));
      // Clear changed slots before validating final destinations, so swaps work.
      changed.forEach((i:number)=>target.clearMIDIMapping(i));
      changed.forEach((i:number)=>{
        if(next[i]===null)return;
        const previous=old.get(i);
        withPath(context,[...childPath,i],()=>{
          if(previous){edit(previous,next[i],items,defs,context,[...childPath,i]);m.restoreImportedMapping(target,i,previous);}
          else target.setMIDIMapping(i,next[i]);
        });
      });continue;
    }
    const child=branch(childRule,next,defs);
    if((target instanceof m.MIDIMapping && (key==='destination'||key==='range')) || (target instanceof m.Song && key==='liveQuantize')) {
      assign(target,key,next,context,childPath);continue;
    }
    if(child.type==='array') {
      next.forEach((v:any,i:number)=>{
        const rowPath=[...childPath,i],old=current[i];
        if(matches(old,v,child.items!,defs,rowPath,context))return;
        if(target instanceof m.Groove && key==='steps')withPath(context,rowPath,()=>target.setStep(i,v));
        else if(target instanceof m.FMSynthParameters && key==='modValues')withPath(context,rowPath,()=>target.setModValue(i,v));
        else edit(old,v,child.items!,defs,context,rowPath);
      });
    } else if(child.type==='object')edit(current,next,child,defs,context,childPath);
    else assign(target,key,next,context,childPath);
  }
}
