const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name='DEFAULT',fw='6.6.x')=>fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`);
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/songs`).filter(n=>n.endsWith('.m8s')))test(`writeSong exact ${fw}/${name}`,()=>{
 const input=fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}`),song=api.readSong(input);
 assert.deepEqual(api.writeSong(song),new Uint8Array(input));
});
test('loaded copies retain encoding independently of source and output bytes',()=>{
 const input=bytes(),expected=new Uint8Array(input),song=api.readSong(input);input.fill(0);
 for(const copy of [song,song.clone(),new api.Song(song),new api.Song(song).clone()]){
  assert.deepEqual(api.writeSong(copy),expected);api.writeSong(copy).fill(0);assert.deepEqual(api.writeSong(copy),expected);
 }
});
test('synthetic empty directory remains byte exact',()=>{
 const input=fs.readFileSync(`${root}/fixtures/6.6.x/songs/DIR_EMPTY_SYNTHETIC.bin`);
 assert.deepEqual(api.writeSong(api.readSong(input).clone()),new Uint8Array(input));
});
test('wrong inputs and forged instances are validation errors',()=>{
 for(const value of [null,undefined,{},[],new Uint8Array(),Object.create(api.Song.prototype)])assert.throws(()=>api.writeSong(value),api.M8ValidationError);
});
test('fresh options write without attaching loaded provenance',()=>{
 const original=api.readSong(bytes()),{metadata,scale,key,...options}=original;
 const fresh=new api.Song({...options,key:key.value},{schemaVersion:original.schema.version});
 assert.equal(api.readSong(api.writeSong(fresh)).name,fresh.name);assert.equal(fresh.metadata.source,undefined);
});
test('instrument and MIDI edits serialize with their saved index context',()=>{
 const s=api.readSong(bytes('MIDI_WAV_A'));s.instruments[0].name='CHANGED';
 const mapping=s.midiMappings.find(Boolean);mapping.control=2;
 const reread=api.readSong(api.writeSong(s));assert.equal(reread.instruments[0].name,'CHANGED');assert.equal(reread.midiMappings.find(Boolean).control.value,2);
});
