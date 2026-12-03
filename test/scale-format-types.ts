import {Scale, readScale, writeScale} from '../src';
import type {FileWriteOptions, FileReadOptions} from '../src';
const scale=new Scale();
const binary:Uint8Array=writeScale(scale);
const json:string=writeScale(scale,{format:'json'});
const yaml:string=writeScale(scale,{format:'yaml',preserveBytes:false});
const decoded:Scale=readScale(json,{format:'json'});
declare const writeOptions:FileWriteOptions;
const dynamic:Uint8Array|string=writeScale(scale,writeOptions);
declare const readOptions:FileReadOptions;
readScale(dynamic,readOptions);
// @ts-expect-error Text requires an explicit format.
readScale(json);
// @ts-expect-error Preservation is only a text-output option.
writeScale(scale,{format:'m8',preserveBytes:true});
// @ts-expect-error A format option does not perform schema conversion.
writeScale(scale,{format:'json',schemaVersion:'4.0.1'});
// @ts-expect-error Reader options cannot control preservation export.
readScale(yaml,{format:'yaml',preserveBytes:false});
void [binary,decoded];

// @ts-expect-error Binary format requires bytes.
readScale(json,{format:'m8'});
// @ts-expect-error Text format requires a string.
readScale(binary,{format:'json'});
