import {validationAt, validationChild, validationError, type ValidationLocation} from './validation';

function integer(value: number, width: number, radix: number, path: ValidationLocation): string {
  if (!Number.isSafeInteger(value) || value < 0)
    throw validationError(validationChild(path, 'value'), 'a nonnegative safe integer');
  if (!Number.isSafeInteger(width) || width < 1)
    throw validationError(validationChild(path, 'width'), 'a positive safe integer');
  const digits = value.toString(radix).toUpperCase();
  try { return digits.padStart(width, '0'); }
  catch (cause) {
    if (cause instanceof RangeError)
      throw validationError(validationChild(path, 'width'), 'a positive safe integer width representable as a string by this runtime', {cause});
    throw cause;
  }
}

/** Generic formatting helpers shared across M8 domain objects and application code.
 * @category Display
 * @remarks Formatting never clamps, wraps or truncates values. These helpers do not
 * apply field-specific limits, sentinel meanings, units or visibility rules. A runtime-rejected
 * padding width raises M8ValidationError with the original RangeError as cause.
 */
export const display = Object.freeze({
  /** Format a nonnegative safe integer as uppercase hexadecimal.
   * @param value - Numeric value, not a hexadecimal string.
   * @param width - Minimum digit count; defaults to 2. Must be representable by the runtime. Larger values are never truncated.
   * @throws {@link M8ValidationError} for invalid values or widths.
   * @example display.hex(15); // "0F"
   */
  hex(value: number, width = 2): string { return integer(value, width, 16, validationAt('display.hex')); },
  /** Format a nonnegative safe integer as padded decimal text.
   * @param value - Numeric integer value.
   * @param width - Minimum digit count; defaults to 2. Must be representable by the runtime. Larger values are never truncated.
   * @throws {@link M8ValidationError} for invalid values or widths.
   * @example display.decimal(15, 3); // "015"
   */
  decimal(value: number, width = 2): string { return integer(value, width, 10, validationAt('display.decimal')); },
  /** Format a boolean as ON or OFF, without truthiness coercion.
   * @param value - An actual boolean.
   * @throws {@link M8ValidationError} when value is not a boolean.
   * @remarks Domain-specific disabled text such as a ScaleInterval's -- remains on the domain object.
   */
  boolean(value: boolean): 'ON' | 'OFF' {
    if (typeof value !== 'boolean') throw validationError(validationAt('display.boolean','value'), 'a boolean');
    return value ? 'ON' : 'OFF';
  },
});
