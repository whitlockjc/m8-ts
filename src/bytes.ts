// Intrinsic typed-array branding works across realms and ignores forged
// prototypes, proxies, and caller-supplied Symbol.toStringTag values.
const typedArrayName = Object.getOwnPropertyDescriptor(
  Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag,
)!.get!;
/** @internal Shared byte-array identity test; no coercion or property reads. */
export function isByteArray(value: unknown): value is Uint8Array {
  return ArrayBuffer.isView(value) && typedArrayName.call(value) === 'Uint8Array';
}
