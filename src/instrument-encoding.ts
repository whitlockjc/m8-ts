/** Private encoding data; never part of the package API or public provenance. */
interface Encoding { readonly record: Uint8Array; readonly header?: Uint8Array; readonly table?: Uint8Array; }
const emptySongNames=new WeakSet<object>();
/** Empty Song slots use FF name bytes while exposing an empty public name. */
export function markEmptySongName<T extends object>(value:T):T { emptySongNames.add(value);return value; }
export function hasEmptySongName(value:object):boolean { return emptySongNames.has(value); }
const records = new WeakMap<object, Encoding>();
const parameters = new WeakMap<object, Uint8Array>();
export function captureInstrumentEncoding<T extends object>(value:T,record:Uint8Array,header?:Uint8Array,table?:Uint8Array):T {
  records.set(value,{record:new Uint8Array(record),header:header && new Uint8Array(header),table:table && new Uint8Array(table)}); return value;
}
export function transferInstrumentEncoding<T extends object>(from:object,to:T):T {
  const e=records.get(from);if(e)records.set(to,e);if(emptySongNames.has(from))emptySongNames.add(to);return to;
}
export function instrumentEncodingOf(value:object):Encoding|undefined {
  const e=records.get(value);return e && {record:new Uint8Array(e.record),header:e.header && new Uint8Array(e.header),table:e.table && new Uint8Array(e.table)};
}
export function captureParameterEncoding<T extends object>(value:T,bytes:Uint8Array):T {
  parameters.set(value,new Uint8Array(bytes));return value;
}
export function transferParameterEncoding<T extends object>(from:object,to:T):T {
  const e=parameters.get(from);if(e)parameters.set(to,e);return to;
}
export function parameterEncodingOf(value:object):Uint8Array|undefined {
  const e=parameters.get(value);return e && new Uint8Array(e);
}
