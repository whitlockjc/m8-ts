'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Y=require('yaml');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=x=>Buffer.from(x);
for(const fw of ['6.5.x','6.6.x'])for(const [kind,folder,ext] of [['Scale','scales','m8n'],['Theme','themes','m8t'],['Instrument','instruments','m8i']])
 for(const name of fs.readdirSync(`${root}/fixtures/${fw}/${folder}`).filter(n=>n.endsWith('.'+ext)))test(`compact YAML lossless ${fw}/${folder}/${name}`,()=>{
  const source=fs.readFileSync(`${root}/fixtures/${fw}/${folder}/${name}`),value=a['read'+kind](source);
  const expanded=a['write'+kind](value,{format:'yaml'}),compact=a['write'+kind](value,{format:'yaml',compact:true});
  assert.equal(a['write'+kind](value,{format:'yaml',compact:false}),expanded);
  assert.deepEqual(Y.parse(compact),Y.parse(expanded));
  const read=a['read'+kind](compact,{format:'yaml'});assert.deepEqual(bytes(a['write'+kind](read)),source);assert.deepEqual(bytes(a['write'+kind](read.clone())),source);
 });
for(const [fw,name] of [['6.5.x','DEFAULT'],['6.5.x','MIDI_MAPPING'],['6.6.x','DEFAULT'],['6.6.x','MIDI_SAM_C']])test(`compact Song ${fw}/${name} preserves banks, owner labels and bytes`,()=>{
 const source=fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`),song=a.readSong(source);
 const compact=a.writeSong(song,{format:'yaml',compact:true}),expanded=a.writeSong(song,{format:'yaml'});
 assert.deepEqual(Y.parse(compact),Y.parse(expanded));assert.ok(compact.split('\n').length<expanded.split('\n').length);
 assert.deepEqual(bytes(a.writeSong(a.readSong(compact,{format:'yaml'}))),source);
 assert.deepEqual(bytes(a.writeSong(song)),source);
});
for(const [kind,make] of [['Scale',()=>new a.Scale()],['Theme',()=>new a.Theme()],['Instrument',()=>new a.Sampler({}, {schemaVersion:'6.0.2'})],['Song',()=>new a.Song({}, {schemaVersion:'6.6.2'})]]){
 test(`${kind} compact semantic-only output and option validation`,()=>{
  const value=make(),write=a['write'+kind],read=a['read'+kind];
  const text=write(value,{format:'yaml',compact:true,preserveBytes:false});assert.equal(Y.parse(text).preservation,undefined);
  assert.deepEqual(bytes(write(read(text,{format:'yaml'}))),bytes(write(value)));
  for(const options of [{compact:true},{format:'m8',compact:false},{format:'json',compact:true},{format:'json',compact:false},{format:'yaml',compact:null},{format:'yaml',compact:1}])assert.throws(()=>write(value,options),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='options.compact');
  for(const reader of [read,a.readM8])assert.throws(()=>reader(text,{format:'yaml',compact:true}),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='options.compact');
  let calls=0;write(value,{format:'yaml',get compact(){calls++;return true;}});assert.equal(calls,1);
  const cause=new Error('caller compact getter');assert.throws(()=>write(value,{format:'yaml',get compact(){throw cause;}}),e=>e===cause);
 });
}
test('compact YAML matches the reviewed small-leaf examples and leaves long paths expanded',()=>{
 const instrument=a.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_PARAMS.m8i`));
 const text=a.writeInstrument(instrument,{format:'yaml',compact:true});
 assert.match(text,/playMode: \{ value: 0x08, label: OSC PP \}/);
 const scale=a.writeScale(new a.Scale(),{format:'yaml',compact:true});assert.match(scale,/- \{ enabled: true, offset: 0 \}/);
 const theme=a.writeTheme(new a.Theme(),{format:'yaml',compact:true});assert.match(theme,/background: \{ r: 0x00, g: 0x00, b: 0x00 \}/);
 const table=a.writeInstrument(a.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`)),{format:'yaml',compact:true});
 assert.match(table,/fx1: \{ command: 0x80, value: 0x01 \}/);
 assert.match(text,/preservation:\n/);
});
