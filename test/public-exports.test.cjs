'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const ts=require('typescript');
const api=require('../dist/src');
const expected=require('../scripts/public-exports.json');
test('root exports contain only the reviewed runtime API',()=>{
 assert.deepEqual(Object.keys(api).sort(),expected.runtime);
});
test('source export inventory matches the reviewed runtime and type API',()=>{
 const file=path.resolve('src/index.ts');
 const program=ts.createProgram([file],{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,strict:true});
 const checker=program.getTypeChecker();
 const names=checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file))).map(s=>s.name).sort();
 assert.deepEqual(names,[...expected.runtime,...expected.types].sort());
});
test('an external consumer can use emitted declarations without source imports',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'m8-api-consumer-'));
 try {
  const file=path.join(dir,'consumer.ts');
  // Exercise the declaration graph, including private adapter dependencies.
  const source=`import {readM8, readSong, readInstrument, parseM8, Song, FX} from ${JSON.stringify(path.resolve('dist/src'))};
import type {FXCommandValue, ModulatorSlots, ParsedM8File, SongOptions} from ${JSON.stringify(path.resolve('dist/src'))};
const bytes=new Uint8Array();
const parsed:ParsedM8File=parseM8(bytes);
const doc=readM8(bytes);
if(doc instanceof Song) { const tempo:number=doc.tempo; }
const song=readSong(bytes); const copy=new Song(song);
const instrument=readInstrument(bytes);
if(instrument.type!=='none') { const slots:ModulatorSlots=instrument.modulators; const length:4=slots.length; }
const choice:FXCommandValue|null=FX.resolveCommand(255);
if(choice?.known) { const label:string=choice.label; }
// @ts-expect-error Removed adapter is not an exported reader.
import {songView} from ${JSON.stringify(path.resolve('dist/src'))};
// @ts-expect-error Collections stay fixed in emitted declarations.
song.instruments.push(instrument);
`;
  fs.writeFileSync(file,source);
  const program=ts.createProgram([file],{strict:true,noEmit:true,noUncheckedIndexedAccess:true,skipLibCheck:false,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
  const diagnostics=ts.getPreEmitDiagnostics(program);
  assert.deepEqual(diagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
  assert.ok(!program.getSourceFiles().some(f=>f.fileName.startsWith(path.resolve('src')+path.sep)),'Consumer must use emitted declarations, not source');
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
