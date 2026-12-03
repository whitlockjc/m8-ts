import {enumValue} from './values';
import type {Catalog, EnumValue} from './values';
import {validationError, type ValidationLocation} from './validation';

// Internal shared lookup: exact names, one match per code, no coercion or mutation.
export function resolveEnum<C extends Catalog>(catalog: C, input: number | string, path: ValidationLocation, maximum = 255): EnumValue<C> {
  if (typeof input === 'number') {
    if (!Number.isInteger(input) || input < 0 || input > maximum)
      throw validationError(path, `an integer from 0 through ${maximum}`);
    return enumValue(catalog, input);
  }
  if (typeof input !== 'string' || input.length === 0)
    throw validationError(path, 'a numeric code, nonempty canonical ID or exact M8 label');
  const matches = Object.entries(catalog).filter(([,entry]) => entry.id === input || entry.label === input);
  if (matches.length === 1) return enumValue(catalog, Number(matches[0]![0]));
  if (matches.length > 1)
    throw validationError(path, `an unambiguous canonical ID; ${JSON.stringify(input)} matches ${matches.map(([code, entry]) => `${entry.id} (${code})`).join(', ')}`);
  throw validationError(path, `a canonical ID or exact M8 label in this context; received ${JSON.stringify(input)}`);
}

/** Internal semantic lookup. Stored unset codes remain in the canonical catalog. */
export function resolveNullableEnum<C extends Catalog>(catalog: C, input: number | string | null, sentinel: number, path: ValidationLocation): EnumValue<C> | null {
  if (input === null) return null;
  const value = resolveEnum(catalog, input, path);
  return value.value === sentinel ? null : value;
}
