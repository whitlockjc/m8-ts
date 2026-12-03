/** Private source encoding, independent of public provenance. */
const encodings = new WeakMap<object, Uint8Array>();
export function captureThemeEncoding<T extends object>(value: T, bytes: Uint8Array): T {
  encodings.set(value, new Uint8Array(bytes));
  return value;
}
export function transferThemeEncoding<T extends object>(from: object, to: T): T {
  const bytes = encodings.get(from);
  if (bytes) encodings.set(to, bytes); // Private snapshots are never mutated.
  return to;
}
export function themeEncodingOf(value: object): Uint8Array | undefined {
  const bytes = encodings.get(value);
  return bytes && new Uint8Array(bytes);
}
