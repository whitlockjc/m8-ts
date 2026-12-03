import {validationError, M8ValidationError} from './validation';

import {isByteArray} from './bytes';

/** @internal Shared runtime argument contract for all public byte readers. */
export function validateByteInput(input: unknown, path: string): asserts input is Uint8Array {
  if (!isByteArray(input))
    throw validationError(path, 'a Uint8Array of file bytes (including a Node Buffer)');
}
