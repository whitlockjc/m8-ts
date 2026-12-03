/** Internal encoding snapshots are independent of public provenance. Never exported by the package. */
interface Encoding { readonly body: Uint8Array; readonly header?: Uint8Array; readonly name: string | null; }
const encodings = new WeakMap<object, Encoding>();
export function captureScaleEncoding<T extends object>(value: T, body: Uint8Array, name: string | null, header?: Uint8Array): T {
  encodings.set(value, {body:new Uint8Array(body), name, header:header && new Uint8Array(header)});
  return value;
}
export function transferScaleEncoding<T extends object>(from: object, to: T): T {
  const encoding=encodings.get(from);
  // The owned snapshot is immutable internally; consumers only receive defensive copies.
  if(encoding) encodings.set(to,encoding);
  return to;
}
export function scaleEncodingOf(value: object): Encoding | undefined {
  const e=encodings.get(value);
  return e && {body:new Uint8Array(e.body),name:e.name,header:e.header && new Uint8Array(e.header)};
}
