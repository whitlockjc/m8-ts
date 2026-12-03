/** Private original directory encoding, independent of public provenance. */
interface DirectoryEncoding { readonly directory:string; readonly bytes:Uint8Array; }
const directories=new WeakMap<object,DirectoryEncoding>();
export function captureSongDirectory<T extends object>(song:T,directory:string,bytes:Uint8Array):T {
  directories.set(song,{directory,bytes:new Uint8Array(bytes)});return song;
}
export function transferSongEncoding<T extends object>(from:object,to:T):T {
  const value=directories.get(from);if(value)directories.set(to,value);
  const file=files.get(from);if(file)files.set(to,file);return to;
}
export function songDirectoryEncodingOf(song:object):DirectoryEncoding|undefined {
  const value=directories.get(song);return value && {directory:value.directory,bytes:new Uint8Array(value.bytes)};
}

interface FileEncoding { readonly bytes:Uint8Array; readonly schemaVersion:string; }
const files=new WeakMap<object,FileEncoding>();
/** Reader-only capture; public metadata never supplies the serialization source. */
export function captureSongFile<T extends object>(song:T,bytes:Uint8Array,schemaVersion:string):T {
  files.set(song,{bytes:new Uint8Array(bytes),schemaVersion});return song;
}
/** Private immutable source encoding, shared by lossless copies. */
export function songFileEncodingOf(song:object):FileEncoding|undefined { return files.get(song); }
