/** @internal Shared bootstrap validation; never constructs a library error. */
export function validateErrorOptions(options: ErrorOptions | undefined, context: string): void {
  if (options !== undefined && (options === null || typeof options !== 'object' || Array.isArray(options)))
    throw new TypeError(`${context}.options: expected an Error options object or undefined`);
  // Error installs cause itself (including inherited cause), reading it once.
  // Do not inspect or clone arbitrary causes, or invoke getters before super().
}
