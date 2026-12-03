'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const songFor=fw=>api.readSong(fs.readFileSync(`${root}/fixtures/${fw}/songs/DEFAULT.m8s`));
const inst=p=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${p}_TABLE.m8i`));
for(const fw of ['6.5.x','6.6.x'])test(`${fw} shared tables cover all active types, both replacement paths and detached owners`,()=>{
 const song=songFor(fw),bank=song.tables;
 for(const [n,prefix]of ['SAM','WAV','MAC','FM','HYP','EXT','MID'].entries()) {
  const index=n===6?127:n,input=prefix==='HYP' && fw==='6.6.x'?api.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/HYP_DEFAULT.m8i`)):instrumentForSong(song,inst(prefix)),installed=song.setInstrument(index,input);
  assert.equal(installed.table,bank[index]);assert.notEqual(installed.table,input.table);
  installed.table.rows[0].transpose=17;assert.equal(bank[index].rows[0].transpose,17);
  bank[index].rows[0].fx1.value=29;assert.equal(installed.table.rows[0].fx1.value,29);
  const prior=installed.table;installed.table=input.table;
  assert.equal(song.tables,bank);assert.equal(bank[index],installed.table);assert.notEqual(prior,installed.table);
  const shared=song.setTable(index,prior);assert.equal(shared,installed.table);assert.equal(shared.instrument,installed);
  const output=api.writeInstrument(installed);assert.equal(output[229],17);assert.equal(output[232],29);
  for(const bad of [null,{},Object.create(api.Table.prototype)]) {
   assert.throws(()=>{installed.table=bad},api.M8ValidationError);assert.equal(bank[index],shared);
   assert.throws(()=>song.setTable(index,bad),api.M8ValidationError);assert.equal(bank[index],shared);
  }
  const replacement=song.setInstrument(index,installed);assert.notEqual(replacement.table,shared);
  installed.table=input.table;assert.equal(bank[index],replacement.table);assert.notEqual(bank[index],installed.table);
  installed.table.rows[0].transpose=31;assert.notEqual(bank[index].rows[0].transpose,31);
 }
 const original=bank[127],oldInstrument=song.instruments[127];
 song.setInstrument(127,new api.None({name:'EMPTY'},{schemaVersion:oldInstrument.schema.version}));
 assert.equal(song.instruments[127].table,null);assert.equal(bank[127].instrument,undefined);assert.deepEqual(bank[127].rows,original.rows);
 oldInstrument.table.rows[0].transpose=73;assert.notEqual(bank[127].rows[0].transpose,73);
 const detached=song.setTable(128,inst('SAM').table);assert.equal(detached.instrument,undefined);
 for(const copy of [song.clone(),new api.Song(song)]) {
  for(let i=0;i<6;i++){assert.equal(copy.tables[i],copy.instruments[i].table);assert.equal(copy.tables[i].instrument,copy.instruments[i]);assert.notEqual(copy.tables[i],bank[i]);}
  copy.tables[0].rows[0].transpose=44;assert.notEqual(bank[0].rows[0].transpose,44);
 }
});
test('Song constructor bank is authoritative and copied; instrument copies remain standalone',()=>{
 const original=songFor('6.5.x'),sampler=inst('SAM');
 const keys=['name','tempo','transpose','groove','scaleIndex','liveQuantize','midiSettings','mixer','effects','eqs','instruments','scales','tables','phrases','chains','grooves','rows','midiMappings'];
 const options=Object.fromEntries(keys.map(k=>[k,original[k]]));options.key=original.key.value;
 options.instruments=[...original.instruments];options.instruments[0]=sampler;
 const song=new api.Song(options,{schemaVersion:original.schema.version});
 assert.equal(song.tables[0],song.instruments[0].table);assert.deepEqual(song.tables[0].rows,original.tables[0].rows);assert.notDeepEqual(song.tables[0].rows,sampler.table.rows);
 const standalone=song.instruments[0].clone();standalone.table=sampler.table;
 assert.notEqual(standalone.table,song.tables[0]);assert.deepEqual(song.tables[0].rows,original.tables[0].rows);
});
test('existing embedded fixture tables share identity immediately after reading',()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/HYP_EMB_A.m8s`));
 assert.equal(song.instruments[127].table,song.tables[127]);assert.equal(song.tables[127].instrument,song.instruments[127]);
});
