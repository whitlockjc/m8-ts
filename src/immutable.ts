import {isByteArray} from './bytes';

/** Read-only snapshot type for immutable records; editable classes use explicit cloning.
 * @category Values and Metadata
 */
export type DeepReadonly<T> = T extends Uint8Array ? Uint8Array
  : T extends object ? {readonly [K in keyof T]: DeepReadonly<T[K]>} : T;

export const cloneDomain = Symbol("cloneDomain");

/** Detached public snapshots: no parser internals, shared mutable buffers or lazy caches. */
export function immutableSnapshot<T>(source: T): DeepReadonly<T> {
  const seen = new WeakMap<object, object>();
  function copy(value: unknown): unknown {
    if (value === null || typeof value !== 'object') return value;
    if (isByteArray(value)) return new Uint8Array(value);
    const clone = (value as {[cloneDomain]?: () => object})[cloneDomain];
    if (clone) return clone.call(value);
    const prior = seen.get(value);
    if (prior) return prior;
    const result: Record<string, unknown> | unknown[] = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
    seen.set(value, result);
    const keys = new Set(Object.keys(value).filter(key => !key.startsWith('_')));
    // Generated Kaitai instances expose schema-computed fields as prototype getters.
    for (let proto = Object.getPrototypeOf(value); proto && proto !== Object.prototype && proto !== Array.prototype; proto = Object.getPrototypeOf(proto)) {
      for (const key of Object.getOwnPropertyNames(proto)) {
        if (!key.startsWith('_') && Object.getOwnPropertyDescriptor(proto, key)?.get) keys.add(key);
      }
    }
    for (const key of keys) {
      const child = (value as Record<string, unknown>)[key];
      if (isByteArray(child)) {
        const bytes = new Uint8Array(child);
        Object.defineProperty(result, key, {enumerable: true, get: () => new Uint8Array(bytes)});
      } else {
        Object.defineProperty(result, key, {enumerable: true, value: copy(child)});
      }
    }
    return Object.freeze(result);
  }
  return copy(source) as DeepReadonly<T>;
}
