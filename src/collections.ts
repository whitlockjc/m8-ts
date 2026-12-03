/** Read-only tuple with a schema-defined length; its elements may be editable.
 * @category Values and Metadata
 */
export type FixedTuple<T, N extends number, R extends readonly T[] = readonly []> = number extends N ? readonly T[]
  : R['length'] extends N ? R : FixedTuple<T, N, readonly [...R, T]>;
/** Apply schema-generated counts to public nested collection paths. */
export type FixedCollections<T, Rules, Path extends string = ''> = T extends Uint8Array ? T
  : T extends readonly (infer U)[] ? Path extends keyof Rules
    ? Rules[Path] extends number ? FixedTuple<FixedCollections<U, Rules, `${Path}.*`>, Rules[Path]> : never
    : readonly FixedCollections<U, Rules, `${Path}.*`>[]
  : T extends object ? {readonly [K in keyof T]: FixedCollections<T[K], Rules, Path extends '' ? K & string : `${Path}.${K & string}`>}
  : T;

// Private backing storage is never returned to consumers. Frozen accessor slots
// retain native array reads/iteration while owners publish validated replacements.
const collectionContents = new WeakMap<object, unknown[]>();
/** @internal Create an owned fixed-size array with stable identity. */
export function stableCollection<T extends readonly unknown[]>(values: T): T {
  const contents = Array.from(values);
  const collection = new Array(contents.length);
  for (let index = 0; index < contents.length; index++)
    Object.defineProperty(collection, index, {enumerable:true, get:()=>contents[index]});
  Object.freeze(collection);
  collectionContents.set(collection, contents);
  return collection as unknown as T;
}
/** @internal Publish prepared values without replacing the public collection. */
export function updateCollection<T extends readonly unknown[]>(collection: T, values: readonly unknown[]): T {
  const contents = collectionContents.get(collection);
  if (!contents || values.length !== contents.length) throw new TypeError('Expected an owned collection with unchanged length');
  // Read all values before publishing, including when source and destination match.
  const next = Array.from(values);
  for (let index = 0; index < contents.length; index++) contents[index] = next[index];
  return collection;
}
