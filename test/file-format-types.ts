import {readM8,readTheme,readInstrument,readSong,writeTheme,writeInstrument,writeSong,Theme,Sampler,Song} from '../src';
import type {FileReadOptions,FileWriteOptions} from '../src';
const theme=new Theme(),instrument=new Sampler({}, {schemaVersion:'6.0.2'}),song=new Song({}, {schemaVersion:'6.6.2'});
const text:string=writeTheme(theme,{format:'json'});
const instrumentText:string=writeInstrument(instrument,{format:'yaml'});
const songText:string=writeSong(song,{format:'yaml',preserveBytes:false});
const bytes:Uint8Array=writeSong(song);
readM8(text,{format:'json'});readTheme(text,{format:'json'});readInstrument(instrumentText,{format:'yaml'});readSong(songText,{format:'yaml'});
declare const readOptions:FileReadOptions;declare const writeOptions:FileWriteOptions;
const dynamic:Uint8Array|string=writeSong(song,writeOptions);readSong(dynamic,readOptions);readM8(dynamic,readOptions);
// @ts-expect-error Explicit text format required.
readSong(songText);
// @ts-expect-error Binary input and text format cannot be mixed.
readM8(bytes,{format:'json'});
// @ts-expect-error Binary output cannot select text preservation.
writeTheme(theme,{format:'m8',preserveBytes:false});
// @ts-expect-error No conversion target in writer options.
writeInstrument(instrument,{format:'json',schemaVersion:'6.0.1'});
const compactYaml:string=writeSong(song,{format:'yaml',compact:true});
writeInstrument(instrument,{format:'yaml',compact:false,preserveBytes:false});
// @ts-expect-error compact is YAML output only.
writeTheme(theme,{format:'json',compact:true});
// @ts-expect-error compact is not a reader option.
readSong(compactYaml,{format:'yaml',compact:true});
// @ts-expect-error compact must be boolean.
writeTheme(theme,{format:'yaml',compact:1});

writeSong(song,{format:'yaml',comments:true,compact:true});
writeInstrument(instrument,{format:'yaml',comments:false,preserveBytes:false});
// @ts-expect-error comments are YAML output only.
writeTheme(theme,{format:'json',comments:true});
// @ts-expect-error comments are not a reader option.
readSong(compactYaml,{format:'yaml',comments:true});
// @ts-expect-error comments must be boolean.
writeTheme(theme,{format:'yaml',comments:1});
