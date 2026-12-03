import { catalogs } from '../generated/catalogs';
export { catalogs };
export type UnknownValue = { readonly kind: 'unknown'; readonly value: number };
export type Catalog = Readonly<Record<number, { readonly id: string; readonly label: string }>>;
type NumericKey<K> = K extends number ? K : K extends `${infer N extends number}` ? N : never;
// Distribute over catalog unions so newer firmware-only entries remain valid.
/** A recognized numeric choice with correlated id and M8 label.
 * @category Values and Metadata
 */
export type KnownEnumValue<C extends Catalog = Catalog> = C extends Catalog ? {
  [K in keyof C]: C[K] extends { readonly id: infer I extends string; readonly label: infer L extends string }
    ? Readonly<{ known: true; id: I; label: L; value: NumericKey<K> }> : never
}[keyof C] : never;
/** An unrecognized stored code, preserved numerically without an invented label.
 * @category Values and Metadata
 */
export type UnknownEnumValue = Readonly<{ known: false; value: number; id: undefined; label: undefined }>;
/** A named numeric choice, or an explicitly preserved unknown code.
 * @category Values and Metadata
 */
export type EnumValue<C extends Catalog = Catalog> = KnownEnumValue<C> | UnknownEnumValue;
export function unknownEnum(value: number): UnknownEnumValue {
  return Object.freeze({ known: false, value, id: undefined, label: undefined });
}
export function enumValue<C extends Catalog>(catalog: C, value: number): EnumValue<C> {
  const entry = catalog[value];
  if (!entry) return unknownEnum(value);
  // The schema-derived catalog supplies the correlated code, identifier and label.
  return Object.freeze({ known: true, value, id: entry.id, label: entry.label }) as KnownEnumValue<C>;
}
export function toggle(value: number): boolean | UnknownValue {
  return value === 0 ? false : value === 1 ? true : Object.freeze({ kind: 'unknown', value });
}
