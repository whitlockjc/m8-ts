const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']]) {
 test(`${fw} None default public construction reproduces fixture`,()=>equal(api.writeInstrument(new api.None({name:'NONE_DEFAULT'},{schemaVersion})),bytes('NONE_DEFAULT',fw)));
 for(const name of fw==='6.5.x'?['NONE_DEFAULT','NONE_TABLE']:['NONE_DEFAULT'])test(`${fw}/${name}: lossless None reading, copying and cloning`,()=>{
  const input=bytes(name,fw),expected=Buffer.from(input),none=api.readInstrument(input);input.fill(0);
  for(const v of [none,none.clone(),new api.None(none),new api.None(none).clone()])equal(api.writeInstrument(v),expected);
  const out=api.writeInstrument(none);out.fill(0);equal(api.writeInstrument(none),expected);
  assert.equal(new api.None(none).metadata.source,undefined);
  for(const k of ['transpose','tableTick','eqIndex','table','modulators','filter','amplifier','mixer'])assert.equal(none[k],null);
 });
 test(`${fw} None preserves every opaque body byte, hidden general fields, Table and name bytes`,()=>{
  const raw=bytes('NONE_DEFAULT',fw);raw[27]=253;raw[28]=254;
  for(let i=29;i<357;i++)raw[i]=(i*71)%256;
  raw[15]=255; // Uninterpreted non-ASCII name, retained rather than normalized.
  const none=api.readInstrument(raw);assert.equal(none.name,null);
  for(const v of [none,none.clone(),new api.None(none)])equal(api.writeInstrument(v),raw);
 });
 test(`${fw} new None name uses schema-sized zero padding`,()=>{
  const expected=bytes('NONE_DEFAULT',fw);expected.fill(0,15,27);expected.write('EMPTY',15,'ascii');
  equal(api.writeInstrument(new api.None({name:'EMPTY'},{schemaVersion})),expected);
 });
 test(`${fw} embedded None exports original record and default standalone Table`,()=>{
  const raw=fs.readFileSync(`${root}/fixtures/${fw}/songs/DEFAULT.m8s`),song=api.readSong(raw);
  const none=song.instruments.find(i=>i.type==='none');assert.ok(none);
  const expected=bytes('NONE_DEFAULT',fw);expected.set(none.metadata.source.bytes,14);
  for(const v of [none,none.clone(),new api.None(none),song.clone().instruments[song.instruments.indexOf(none)]])equal(api.writeInstrument(v),expected);
  equal(song.metadata.source.bytes,raw);
 });
}
