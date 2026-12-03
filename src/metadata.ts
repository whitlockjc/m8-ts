import {validationError, validationProperty} from './validation';
import {isByteArray} from './bytes';
import {immutableSnapshot} from './immutable';
import {instrumentRecords} from '../generated/instrument-records';
import type {FileKind, FileMetadata, InstrumentMetadata, FileSource, MetadataOptions} from './models';
import type {Firmware} from './parser';

declare function require(id: string): unknown;
const routes = require('../../generated/registry.json') as readonly {kind: FileKind; version: string; firmware: Firmware}[];

function record(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ArrayBuffer.isView(value))
    throw validationError(path, 'a metadata object');
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !keys.includes(key))
      throw validationError(validationProperty(path,key), 'a declared metadata field');
  }
  return value as Record<string, unknown>;
}
function sourceSnapshot(value: unknown, path: string): FileSource | undefined {
  if (value === undefined) return;
  const input = record(value, path, ['bytes']);
  const bytes = input.bytes; // Read caller getters once, outside the native-copy catch.
  if (!isByteArray(bytes)) throw validationError(`${path}.bytes`, 'a Uint8Array of source bytes (including a Node Buffer)');
  let copy: Uint8Array;
  try { copy = new Uint8Array(bytes); }
  catch (cause) {
    if (cause instanceof TypeError) throw validationError(`${path}.bytes`, 'a readable, non-detached Uint8Array of source bytes', {cause});
    throw cause;
  }
  return {bytes: copy};
}
function version(value: unknown, versions: readonly string[], path: string): string | undefined {
  if (value === undefined) return;
  if (typeof value !== 'string' || !versions.includes(value))
    throw validationError(path, `a registered schema version: ${versions.join(', ')}`);
  return value;
}
function targets(value: unknown, compatible: readonly Firmware[], path: string): Firmware[] {
  if (!Array.isArray(value)) throw validationError(path, 'an array of registered compatible firmware targets');
  const length = value.length;
  for (const key of Reflect.ownKeys(value)) {
    if (key !== 'length' && (typeof key !== 'string' || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length))
      throw validationError(validationProperty(path,key), 'an array index for a firmware target');
  }
  const result: Firmware[] = [];
  for (let i=0; i<length; i++) {
    if (!Object.prototype.hasOwnProperty.call(value,i)) throw validationError(`${path}[${i}]`, 'a present firmware target (sparse arrays are invalid)');
    const target: unknown = value[i];
    if (typeof target !== 'string' || !compatible.includes(target as Firmware))
      throw validationError(`${path}[${i}]`, `a registered compatible firmware target: ${compatible.join(', ')}`);
    if (result.includes(target as Firmware)) throw validationError(`${path}[${i}]`, 'a unique firmware target');
    result.push(target as Firmware);
  }
  return result;
}
/** @internal Validate and snapshot file provenance, independently of content authoring. */
export function fileMetadata<K extends FileKind>(kind: K, options?: MetadataOptions): FileMetadata<K> {
  const path = `${kind[0]!.toUpperCase()}${kind.slice(1)}.metadata`;
  const input = options === undefined ? {} : record(options,path,['kind','schemaVersion','compatibleFirmware','source']);
  const suppliedKind = input.kind;
  if (suppliedKind !== undefined && suppliedKind !== kind) throw validationError(`${path}.kind`, `the matching file kind ${kind}`);
  const registered = routes.filter(r=>r.kind===kind);
  const schemaVersion = version(input.schemaVersion,[...new Set(registered.map(r=>r.version))],`${path}.schemaVersion`);
  const compatible = [...new Set(registered.filter(r=>schemaVersion===undefined || r.version===schemaVersion).map(r=>r.firmware))];
  const suppliedTargets = input.compatibleFirmware;
  const compatibleFirmware = suppliedTargets === undefined ? (schemaVersion===undefined ? [] : compatible) : targets(suppliedTargets,compatible,`${path}.compatibleFirmware`);
  const source = sourceSnapshot(input.source,`${path}.source`);
  return immutableSnapshot({kind,schemaVersion,compatibleFirmware,source}) as FileMetadata<K>;
}
/** @internal Instrument provenance contains record bytes, never a standalone file header. */
export function recordMetadata(options: InstrumentMetadata): InstrumentMetadata {
  const path = 'Instrument.metadata';
  const input = record(options,path,['schemaVersion','source']);
  const schemaVersion = version(input.schemaVersion,[...new Set(Object.values(instrumentRecords).map(r=>r.schemaVersion))],`${path}.schemaVersion`);
  const source = sourceSnapshot(input.source,`${path}.source`);
  return immutableSnapshot({...(schemaVersion===undefined?{}:{schemaVersion}),...(source===undefined?{}:{source})});
}
