const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songDirectoryEncodingOf}=require('../dist/src/song-encoding');
const load=(fw='6.6.x',name='DIR_ROOT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`));
function options(song){const {scale,key,metadata,directory,...rest}=song;return {...rest,key:key.value};}
for(const [fw,name,path]of [['6.5.x','DEFAULT','/Songs/6_5_X/'],['6.6.x','DEFAULT','/Songs/6_6_X/'],['6.6.x','DIR_ROOT','/'],['6.6.x','DIR_EMPTY_B','/']])test(`${fw}/${name} retains directory bytes through copies and clones`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`),song=api.readSong(bytes);bytes.fill(0);
 const expected=songDirectoryEncodingOf(song);assert.equal(song.directory,path);assert.equal(expected.bytes.length,128);
 for(const copy of [song.clone(),new api.Song(song),new api.Song(song).clone()]){
  assert.equal(copy.directory,path);assert.deepEqual(songDirectoryEncodingOf(copy),expected);
  copy.directory='/Other/';assert.equal(song.directory,path);assert.deepEqual(songDirectoryEncodingOf(copy),expected);
  const exposed=songDirectoryEncodingOf(copy);exposed.bytes.fill(0);assert.deepEqual(songDirectoryEncodingOf(copy),expected);
 }
 assert.equal(new api.Song(song).metadata.source,undefined);
});
test('empty loaded path stays empty rather than adopting constructor default',()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DIR_EMPTY_SYNTHETIC.bin`));
 for(const s of [song,song.clone(),new api.Song(song)]){assert.equal(s.directory,'');assert.equal(songDirectoryEncodingOf(s).bytes[0],0);}
});
test('new Songs default directory and validate constructor and setter inputs atomically',()=>{
 const original=load(),input=options(original),schema={schemaVersion:original.schema.version};
 const song=new api.Song(input,schema);assert.equal(song.directory,'/Songs/');assert.equal(songDirectoryEncodingOf(song),undefined);
 for(const value of ['', '/', '/Songs', '/Songs/', 'a'.repeat(127)]){
  song.directory=value;assert.equal(song.directory,value);
  assert.equal(new api.Song({...input,directory:value},schema).directory,value);
 }
 for(const value of [null,12,true,{},[],new String('/Songs/'),'a'.repeat(128),'é','a\0b']){
  const previous=song.directory;
  for(const fn of [()=>{song.directory=value},()=>new api.Song({...input,directory:value},schema)])assert.throws(fn,e=>e instanceof api.M8ValidationError&&e.context==='Song'&&e.path.join('.')==='directory');
  assert.equal(song.directory,previous);
 }
});
