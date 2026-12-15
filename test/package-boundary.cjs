'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const ts=require('typescript');
const {root:schemaRoot}=require('../scripts/source.cjs');
const expected=require('../scripts/public-exports.json');
const repo=path.resolve(__dirname,'..');

test('installed tarball exposes only the root API with complete runtime and declarations',{timeout:300000},()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'m8-packed-consumer-'));
 try {
  const env={...process.env,NODE_PATH:'',npm_config_cache:path.join(temp,'cache')};
  const npm=(args,cwd)=>execFileSync(process.platform==='win32'?'npm.cmd':'npm',args,{cwd,env,encoding:'utf8',timeout:60000});
  // npm test already built the package. Skip prepack here to avoid recursive builds;
  // ordinary npm pack runs prepack, ensuring fresh runtime/declaration artifacts.
  const pack=cwd=>JSON.parse(npm(['pack','--json','--ignore-scripts','--offline','--pack-destination',temp],cwd))[0];
  const packed=pack(repo),files=packed.files.map(x=>x.path);
  for(const file of files)assert.ok(/^(package\.json|README(?:\.md)?|LICENSE(?:\..*)?|dist\/(src|generated)\/.+\.(js|d\.ts)|generated\/[^/]+\.js|generated\/(registry|defaults|object-format)\.json)$/.test(file),`Unexpected packaged file: ${file}`);
  for(const file of ['LICENSE','dist/src/index.js','dist/src/index.d.ts','dist/generated/model.d.ts','generated/FileHeader.js','generated/registry.json','generated/defaults.json'])assert.ok(files.includes(file),file);
  const dependencies=new Map();
  function packDependency(name) {
    if(dependencies.has(name))return;
    const dir=path.join(repo,'node_modules',name),pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));
    dependencies.set(name,pack(dir));
    for(const child of Object.keys(pkg.dependencies||{}))packDependency(child);
  }
  for(const name of Object.keys(require('../package.json').dependencies))packDependency(name);
  const consumer=path.join(temp,'consumer');fs.mkdirSync(consumer);
  fs.writeFileSync(path.join(consumer,'package.json'),JSON.stringify({name:'isolated-m8-consumer',private:true,version:'1.0.0'}));
  npm(['install','--offline','--ignore-scripts','--no-audit','--no-fund','--package-lock=false','--omit=dev',...Array.from(dependencies.values(),d=>path.join(temp,d.filename)),path.join(temp,packed.filename)],consumer);
  execFileSync(process.execPath,['-e',`const a=require('m8-ts'); for(const format of ['json','yaml']) { const s=a.readScale(a.writeScale(new a.Scale({name:'PACKED'}),{format}),{format}); if(s.name!=='PACKED')throw Error('Scale text package roundtrip'); }`],{cwd:consumer,env});
  const installed=path.join(consumer,'node_modules/m8-ts');
  assert.ok(!fs.lstatSync(installed).isSymbolicLink(),'Must install the tarball, not link to the checkout');
  const packedDefaults=JSON.parse(fs.readFileSync(path.join(installed,'generated/defaults.json')));
  assert.equal(Object.keys(packedDefaults).length,42);
  assert.equal(packedDefaults['instrument/6.0.2/hyp'].data.parameters.shape,0);
  assert.ok(!files.some(f=>f.endsWith('.yaml')), 'No YAML parsing or fixture data required at runtime');
  const manifest=JSON.parse(fs.readFileSync(path.join(installed,'package.json')));
  assert.equal(manifest.version,require('../package.json').version);
  assert.notEqual(manifest.private,true);assert.deepEqual(Object.keys(manifest.exports),['.']);
  assert.equal(manifest.dependencies['kaitai-struct'],'0.11.0');
  const fixtures=[];
  for(const firmware of ['6.5.x','6.6.x']){
   const paths=['songs/DEFAULT.m8s','themes/DEFAULT.m8t',firmware==='6.5.x'?'scales/CHROMATIC_DEFAULT.m8n':'scales/CHROMATIC.m8n',...['NONE','SAM','WAV','MAC','FM','HYP','EXT','MID'].map(n=>`instruments/${n}_DEFAULT.m8i`)];
   for(const file of paths){const name=`${firmware}-${path.basename(file)}`;fs.copyFileSync(path.join(schemaRoot,'fixtures',firmware,file),path.join(consumer,name));fixtures.push(name);}
  }
  const forbidden=['dist/src/index.js','dist/src/models.js','dist/src/song.js','src/index','generated/FileHeader.js','generated/registry.json','package.json'];
  const exercise=`
const assert=require('node:assert/strict'),fs=require('node:fs');
assert.deepEqual(Object.keys(api).sort(),${JSON.stringify(expected.runtime)});
const defaultTheme=new api.Theme({textTitles:{r:0}});
assert.equal(defaultTheme.textTitles.g,32);assert.equal(defaultTheme.textTitles.r,0);
assert.equal(api.readTheme(api.writeTheme(defaultTheme)).textTitles.g,32);
assert.equal(new api.Scale().name,'CHROMATIC');
assert.equal(new api.Chain().rows.length,16);assert.equal(new api.ChainRow({phrase:0}).transpose,0);
const defaultPhrase=new api.Phrase();assert.equal(defaultPhrase.rows.length,16);assert.equal(defaultPhrase.rows[0].note,null);
assert.equal(new api.PhraseRow({instrument:0}).instrument,0);
const defaultTable=new api.Table();
assert.equal(defaultTable.rows.length,16);assert.equal(defaultTable.rows[0].fx1.command,null);
assert.equal(new api.TableRow({volume:0}).volume,0);assert.equal(new api.FX().value,0);
const emptyFX=new api.FX({command:null,value:173});
assert.equal(emptyFX.command,null);emptyFX.command=255;assert.equal(emptyFX.command,null);
assert.equal(api.FX.resolveCommand('unset'),null);emptyFX.setCommand(null);assert.equal(emptyFX.value,173);
assert.equal(api.PhraseRow.resolveNote('unset'),null);
assert.equal(api.FMSynthOperatorParameters.resolveModA(0),null);
assert.equal(api.TriggerEnvelopeParameters.resolveSource(255),null);
assert.equal(api.TriggerEnvelopeParameters.resolveSource(0).value,0);
const defaultSong=new api.Song({tempo:123.25},{firmwareVersion:'6.6.x'});
assert.equal(defaultSong.instruments.length,128);assert.equal(defaultSong.instruments[0].name,'');
assert.equal(api.readSong(api.writeSong(defaultSong)).tempo,123.25);
const defaultSampler=new api.Sampler({}, {schemaVersion:'6.0.2'});
assert.equal(defaultSampler.parameters.length,255);
assert.equal(new api.CustomCC().cc,null);assert.equal(new api.ExternalParameters().ccd.cc,4);
const seen=new Set();
for(const filename of ${JSON.stringify(fixtures)}){
 const bytes=fs.readFileSync(filename),parsed=api.parseM8(bytes),doc=api.readM8(bytes);
 seen.add(parsed.kind+':'+parsed.schemaVersion);
 const readers={song:api.readSong,instrument:api.readInstrument,scale:api.readScale,theme:api.readTheme};
 assert.equal(readers[parsed.kind](bytes).constructor,doc.constructor);
 const copy=doc.clone();assert.notEqual(copy,doc);
 if(parsed.kind==='scale')assert.deepEqual(api.writeScale(new api.Scale(copy)),new Uint8Array(bytes));
 if(parsed.kind==='song'){assert.deepEqual(api.writeSong(copy.clone()),new Uint8Array(bytes));copy.tempo=123.25;assert.equal(api.readSong(api.writeSong(copy)).tempo,123.25);const {metadata,scale,key,...values}=copy;const fresh=new api.Song({...values,key:key.value},{schemaVersion:copy.schema.version});assert.equal(api.readSong(api.writeSong(fresh)).tempo,123.25);assert.equal(fresh.metadata.source,undefined);}
 if(parsed.kind==='instrument' && ['none','sampler','wavsynth','macrosynth','fm_synth','hypersynth','external','midi_out'].includes(copy.type))assert.deepEqual(api.writeInstrument(copy.clone()),new Uint8Array(bytes));
 if(parsed.kind==='theme')assert.deepEqual(api.writeTheme(new api.Theme(copy)),new Uint8Array(bytes));
 assert.deepEqual(parsed.bytes,new Uint8Array(bytes));
}
for(const [kind,value] of [['Scale',new api.Scale()],['Theme',defaultTheme],['Instrument',defaultSampler],['Song',defaultSong]]) {
 for(const format of ['json','yaml']) {
  const text=api['write'+kind](value,{format});
  const restored=api['read'+kind](text,{format});
  assert.deepEqual(api['write'+kind](restored),api['write'+kind](value));
  assert.equal(api.readM8(text,{format}).constructor,value.constructor);
 }
}
assert.equal(seen.size,6,'Exercise every registered file layout');
assert.throws(()=>new api.Color({r:256,g:0,b:0}),api.M8ValidationError);
for(const subpath of ${JSON.stringify(forbidden)})assert.throws(()=>require('m8-ts/'+subpath),{code:'ERR_PACKAGE_PATH_NOT_EXPORTED'});
`;
  fs.writeFileSync(path.join(consumer,'consumer.cjs'),"const api=require('m8-ts');\n"+exercise);
  execFileSync(process.execPath,['consumer.cjs'],{cwd:consumer,env,timeout:120000});
  fs.writeFileSync(path.join(consumer,'consumer.mjs'),"import api, {readM8, Song} from 'm8-ts';\nimport {createRequire} from 'node:module';\nconst require=createRequire(import.meta.url);\n"+exercise+"\nassert.equal(readM8,api.readM8);assert.equal(Song,api.Song);\nfor(const subpath of "+JSON.stringify(forbidden)+")await assert.rejects(import('m8-ts/'+subpath),{code:'ERR_PACKAGE_PATH_NOT_EXPORTED'});\n");
  execFileSync(process.execPath,['consumer.mjs'],{cwd:consumer,env,timeout:120000});
  for(const extension of ['cts','mts']){
   const file=path.join(consumer,`types.${extension}`);
   fs.writeFileSync(file,`import {readM8, readSong, parseM8, Song, Delay, FX, Scale, writeScale, Theme, writeTheme, Sampler, writeInstrument, writeSong} from 'm8-ts';
import type {SongOptions, DelayOptions, ParsedM8File} from 'm8-ts';
const defaultSong=new Song({mixer:{mix:0}},{firmwareVersion:'6.6.x'});
const defaultSampler=new Sampler({parameters:{slice:1}},{schemaVersion:'6.0.2'});
const defaultDelay=new Delay();
const encoded:Uint8Array=writeScale(new Scale());
declare const theme:Theme;
const themeBytes:Uint8Array=writeTheme(theme);
declare const sampler:Sampler;
const instrumentBytes:Uint8Array=writeInstrument(sampler);
const songWriter:(song:Song)=>Uint8Array=writeSong;
// @ts-expect-error wrong file kind
writeSong(theme);
// @ts-expect-error Only Instrument objects can be written.
writeInstrument(theme);
// @ts-expect-error There is no conversion options argument.
writeInstrument(sampler,{schemaVersion:"6.0.1"});
// @ts-expect-error A Theme writer cannot accept a Scale.
writeTheme(new Scale());
// @ts-expect-error No writer version/conversion options.
writeTheme(theme, {schemaVersion:'1.0.2'});
// @ts-expect-error Writers accept the appropriate genuine domain object.
writeScale(new Delay());
// @ts-expect-error No implicit conversion options.
writeScale(new Scale(), {schemaVersion:'4.0.1'});
const bytes=new Uint8Array(); const parsed:ParsedM8File=parseM8(bytes);
const doc=readM8(bytes); if(doc instanceof Song){const tempo:number=doc.tempo;}
const song=readSong(bytes); const options:SongOptions=song as unknown as SongOptions;
const delay:Delay=new Delay(song.effects.delay); const choice=FX.resolveCommand(255);
// @ts-expect-error Collections remain fixed in installed declarations.
song.instruments.push(song.instruments[0]);
${forbidden.map(p=>`// @ts-expect-error Unsupported package subpath.\nimport * as hidden${forbidden.indexOf(p)} from 'm8-ts/${p}';`).join('\n')}
`);
   const program=ts.createProgram([file],{strict:true,noEmit:true,noUncheckedIndexedAccess:true,skipLibCheck:false,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.NodeNext,moduleResolution:ts.ModuleResolutionKind.NodeNext});
   assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
   assert.ok(!program.getSourceFiles().some(f=>f.fileName.startsWith(path.join(repo,'src')+path.sep)||f.fileName.startsWith(path.join(repo,'dist')+path.sep)),'Declarations must resolve inside the installed artifact');
  }
  if(process.env.M8_VERIFIED_PACKAGE_DIR){
   const destination=path.resolve(process.env.M8_VERIFIED_PACKAGE_DIR);
   fs.mkdirSync(destination,{recursive:true});
   fs.copyFileSync(path.join(temp,packed.filename),path.join(destination,packed.filename));
  }
 } finally {fs.rmSync(temp,{recursive:true,force:true});}
});
