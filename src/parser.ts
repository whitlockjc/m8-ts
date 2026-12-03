import {validateErrorOptions} from './error-options';
import {validationError, M8ValidationError} from './validation';
import {validateByteInput} from './reader-input';
import type { M8File, Firmware, FileHeader } from '../generated/model';
export type { M8File as ParsedM8File, Firmware } from '../generated/model';
// Keep the untyped CommonJS boundary confined to parser loading.
declare function require(id: string): unknown;
type Stream = { pos: number };
type Constructor<T> = new (stream: Stream) => T;
const KaitaiStream = require('kaitai-struct/KaitaiStream') as new (bytes: ArrayBuffer) => Stream;
const { FileHeader: Header } = require('../../generated/FileHeader.js') as { FileHeader: Constructor<FileHeader> };
type Route = { firmware: Firmware; kind: M8File['kind']; kindId: number; version: string; parser: string; layout: string };
const routes = require('../../generated/registry.json') as Route[];
const readErrorCodes = ['INVALID_FILE', 'UNSUPPORTED_FORMAT', 'AMBIGUOUS_FORMAT', 'TRAILING_BYTES', 'WRONG_FILE_KIND'] as const satisfies readonly ReadErrorCode[];
/** Stable categories of file-reading failure. @category Errors */
export type ReadErrorCode = 'INVALID_FILE' | 'UNSUPPORTED_FORMAT' | 'AMBIGUOUS_FORMAT' | 'TRAILING_BYTES' | 'WRONG_FILE_KIND';
/** Failure to identify, parse, or adapt an M8 file to the domain API.
 * @category Errors
 */
export class M8ReadError extends Error {
  /** Construct a read failure with an optional underlying cause.
   * @param code - Stable failure category.
   * @param message - Diagnostic explanation.
   * @param options - Optional non-null, non-array Error options object. Cause may be any value and is retained by reference; other keys are ignored.
   * @throws TypeError for an unrecognized code, non-string message or invalid options (a native error).
   * @remarks No coercion is performed. Empty messages and inherited cause are supported.
   * Exceptions from caller getters propagate unchanged.
   */
  constructor(/** Stable failure category. */ readonly code: ReadErrorCode, message: string, options?: ErrorOptions) {
    if (typeof code !== 'string' || !(readErrorCodes as readonly string[]).includes(code))
      throw new TypeError(`M8ReadError.code: expected one of ${readErrorCodes.join(', ')}`);
    if (typeof message !== 'string') throw new TypeError('M8ReadError.message: expected a string');
    validateErrorOptions(options, 'M8ReadError');
    super(message, options); this.name = 'M8ReadError';
  }
}
/** Parse a supported file into low-level schema records and original bytes.
 * @category Utilities
 * @param input - Uint8Array file bytes, including a Node Buffer; only the supplied view is copied.
 * @returns Generated schema records, not editable domain objects.
 * @throws {@link M8ValidationError} at parseM8.input for a non-Uint8Array argument. No coercion is performed.
 * @throws {@link M8ReadError} when copying bytes, routing or decoding fails.
 * @remarks The file header alone selects the layout; no conversion is performed.
 * Float fields follow the schema, including non-finite IEEE-754 values; original bytes retain their exact representation. Domain readers may reject decoded values they cannot represent.
 * Records are mutable at runtime and are not a supported authoring API. Prefer readM8 for application code.
 */
export function parseM8(input: Uint8Array): M8File {
  validateByteInput(input, 'parseM8.input');
  try {
    const bytes = new Uint8Array(input); // Own only the supplied view, including Buffer slices.
    const header = new Header(new KaitaiStream(bytes.buffer));
    const version = `${header.schemaVersionMajor}.${header.schemaVersionMinor}.${header.schemaVersionPatch}`;
    // Compare the entire packed word, including its otherwise unused upper nibble.
    const matches = routes.filter(r => r.kindId === header.fileKind &&
      r.version.split('.').reduce((packed, part) => (packed << 4) | Number(part), 0) === header.schemaVersionRaw);
    if (!matches.length) throw new M8ReadError('UNSUPPORTED_FORMAT', `Unsupported M8 kind ${header.fileKind}, schema ${version}`);
    if (new Set(matches.map(r => r.layout)).size !== 1) throw new M8ReadError('AMBIGUOUS_FORMAT', 'Multiple layouts match this header');
    const route = matches[0]!;
    const module = require(`../../generated/${route.parser}.js`) as Record<string, Constructor<{ body: unknown }>>;
    const Parser = module[route.parser]!;
    const stream = new KaitaiStream(bytes.buffer);
    const parsed = new Parser(stream);
    if (stream.pos !== bytes.length) throw new M8ReadError('TRAILING_BYTES', `Unexpected bytes after offset ${stream.pos}`);
    return { kind: route.kind, schemaVersion: route.version, data: parsed.body,
      compatibleFirmware: matches.filter(r => r.layout === route.layout).map(r => r.firmware), bytes: new Uint8Array(bytes) } as M8File;
  } catch (cause) {
    if (cause instanceof M8ReadError) throw cause;
    throw new M8ReadError('INVALID_FILE', 'Malformed or truncated M8 file', { cause });
  }
}


/** Find the registered file schema version for an exact firmware version or minor range.
 * @category File Operations
 * @param m8Version - Numeric major.minor.patch (for example 6.5.2), or major.minor.x (6.6.x).
 * Letter suffixes, leading zeros, whitespace, major-only ranges and latest are not accepted.
 * @param kind - Portable file kind: instrument, song, scale or theme; not an instrument type.
 * @returns The schema version registered for this firmware minor range and file kind.
 * @throws {@link M8ValidationError} for malformed arguments, unsupported minor ranges,
 * or a registry mapping that does not identify a single schema version.
 * @remarks Exact versions resolve through their major.minor.x registry entry. This does
 * not establish patch-specific verification, choose the nearest supported release,
 * read a file, select a writing target or convert data. It does not change reader routing.
 * @example
 * ```ts
 * findSchemaVersion('6.5.2', 'instrument'); // '6.0.1'
 * findSchemaVersion('6.6.x', 'song');       // '6.6.2'
 * ```
 */
export function findSchemaVersion(m8Version: string, kind: M8File['kind']): string {
  if (typeof m8Version !== 'string' || m8Version.trim() !== m8Version || !/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.((0|[1-9][0-9]*)|x)$/.test(m8Version)) {
    throw validationError('findSchemaVersion.m8Version', 'an exact numeric firmware version (6.5.2) or minor range (6.6.x)');
  }
  if (!['instrument', 'song', 'scale', 'theme'].includes(kind)) {
    throw validationError('findSchemaVersion.kind', 'instrument, song, scale or theme');
  }
  const [major, minor] = m8Version.split('.');
  const firmware = `${major}.${minor}.x`;
  const versions = new Set(routes.filter(route => route.firmware === firmware && route.kind === kind).map(route => route.version));
  if (versions.size !== 1) {
    const supported = [...new Set(routes.filter(route => route.kind === kind).map(route => route.firmware))];
    throw validationError('findSchemaVersion.m8Version', `a uniquely registered ${kind} schema in ${supported.join(', ')} (received ${m8Version})`);
  }
  return versions.values().next().value!;
}
