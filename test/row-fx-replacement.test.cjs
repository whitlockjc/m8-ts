'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
'use strict';
const {fxs, fxInputs, fxSlot, replaceFX} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(v,n='DEFAULT')=>api.readSong(fs.readFileSync(`${root}/fixtures/${v}/songs/${n}.m8s`));
const inst=n=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${n}.m8i`));
const state=r=>fxs(r).map(f=>[f.command,f.value]);
const controls=r=>r instanceof api.PhraseRow?[r.note?.value ?? null,r.instrument,r.volume]:[r.transpose,r.volume];
const fresh=C=>new C(C===api.PhraseRow?{note:255,instrument:null,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))}:{transpose:0,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
for(const C of [api.PhraseRow,api.TableRow])test(`${C.name} rejects invalid replacement atomically and copies same-slot FX`,()=>{
 const row=fresh(C),before=fxs(row);
 for(const fx of [null,undefined,{},[],{command:0,value:0},Object.create(api.FX.prototype),row]){
  assert.throws(()=>replaceFX(row, 0, fx),api.M8ValidationError);before.forEach((fx,i)=>assert.equal(fxs(row)[i],fx));
 }
 const copy=replaceFX(row, 0, before[0]);assert.notEqual(copy,before[0]);assert.equal(copy,fxs(row)[0]);
 assert.throws(()=>{row.fx=[]},TypeError);assert.equal('fx' in row,false);assert.equal('setFX' in row,false);
 for(const slot of ['fx1','fx2','fx3']){const original=row[slot];row[slot]=original;assert.notEqual(row[slot],original);assert.equal(row[slot].command,original.command);}
});
for(const C of [api.PhraseRow,api.TableRow])test(`${C.name} retains every command/argument byte and fixed unaffected slots`,()=>{
 const row=fresh(C),original=controls(row);
 for(let byte=0;byte<256;byte++)for(const index of [0,1,2]){
  const before=fxs(row),input=new api.FX({command:byte,value:255-byte}),copy=replaceFX(row, index, input);
  assert.equal(copy.command,byte===255?null:byte);assert.equal(copy.value,255-byte);assert.notEqual(copy,input);assert.notEqual(fxs(row)[index],before[index]);
  for(let i=0;i<3;i++)if(i!==index)assert.equal(fxs(row)[i],before[i]);
  copy.value=byte;assert.equal(input.value,255-byte);input.command=0;assert.equal(copy.command,byte===255?null:byte);
 }
 assert.deepEqual(controls(row),original);const clone=row.clone();assert.deepEqual(state(clone),state(row));
 replaceFX(clone, 0, new api.FX({command:0,value:0}));assert.notEqual(fxs(clone)[0],fxs(row)[0]);
});
for(const v of ['6.5.x','6.6.x'])test(`${v} fixture FX and unrelated stored outliers survive replacement and Song copies`,()=>{
 const raw=fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`);raw[0xaee]=129;raw[0xaef]=254;raw[0xaf0]=254;
 const song=api.readSong(raw),phraseRow=song.phrases[0].rows[0];
 const instrumentRaw=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);instrumentRaw[0xe6]=254;
 song.setTable(255,api.readInstrument(instrumentRaw).table);const tableRow=song.tables[255].rows[0];
 const p=load('6.5.x','PHRASES').phrases[0].rows[0],t=inst('SAM_TABLE').table.rows[0];
 for(const [row,input] of [[phraseRow,p],[tableRow,t]]){
  const original=controls(row);for(let i=0;i<3;i++){const copy=replaceFX(row, i, fxs(input)[i]);assert.deepEqual([copy.command,copy.value],[fxs(input)[i].command,fxs(input)[i].value]);assert.notEqual(copy,fxs(input)[i]);}
  assert.deepEqual(controls(row),original);
 }
 for(const clone of [song.clone(),fixtureConstruct(api.Song, song)]){
  for(const [a,b] of [[clone.phrases[0].rows[0],phraseRow],[clone.tables[255].rows[0],tableRow]]){
   assert.deepEqual(controls(a),controls(b));assert.deepEqual(state(a),state(b));fxs(a)[0].value=(fxs(b)[0].value+1)%256;assert.notEqual(fxs(a)[0].value,fxs(b)[0].value);
  }
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),raw);
});
test('FX copies resolve using destination Phrase/Table context, including modulator commands and missing context',()=>{
 const sampler=inst('SAM_TABLE'),wav=inst('WAV_TABLE'),song=load('6.6.x');song.setInstrument(0,instrumentForSong(song, wav));
 const phrase=song.phrases[0];phrase.rows[0].instrument=0;
 for(const [slot,command] of [[0,0x83],[1,0x93],[2,0]]){
  const source=replaceFX(sampler.table.rows[0], slot, new api.FX({command,value:255}));
  replaceFX(phrase.rows[0], slot, source);replaceFX(wav.table.rows[0], slot, source);replaceFX(song.tables[0].rows[0], slot, source);
  assert.deepEqual(phrase.resolveFX(0,fxSlot(slot)),phrase.resolveFX(0,fxSlot(slot),song.instruments[0]));
  assert.deepEqual(wav.table.resolveFX(0,fxSlot(slot)),wav.table.resolveFX(0,fxSlot(slot),wav));
  assert.equal(source.command,command);assert.equal(source.value,255);
 }
 assert.equal(sampler.table.fxCommandDisplay(0,fxSlot(0)),'PLY');assert.notEqual(phrase.fxCommandDisplay(0,fxSlot(0)),'PLY');
 for(const slot of [0,1]){assert.deepEqual(song.tables[0].resolveFX(0,fxSlot(slot)),song.instruments[0].table.resolveFX(0,fxSlot(slot)));assert.equal(song.tables[0].resolveFX(0,fxSlot(slot)).status,'resolved');assert.deepEqual(song.tables[0].resolveFX(0,fxSlot(slot),sampler),sampler.table.resolveFX(0,fxSlot(slot)));}
 const before=state(phrase.rows[0]);const clone=song.clone();phrase.rows[0].instrument=null;
 assert.equal(phrase.resolveFX(0,fxSlot(0)).status,'requires_instrument');assert.deepEqual(state(phrase.rows[0]),before);
 assert.equal(clone.phrases[0].resolveFX(0,fxSlot(0)).status,'resolved');assert.equal(song.tables[0].fxCommandDisplay(0,fxSlot(2)),'ARP');
 const ownerClone=wav.clone();assert.equal(ownerClone.table.instrument,ownerClone);assert.deepEqual(state(ownerClone.table.rows[0]),state(wav.table.rows[0]));
 replaceFX(ownerClone.table.rows[0], 0, new api.FX({command:254,value:0}));assert.equal(fxs(wav.table.rows[0])[0].command,0x83);
});
test('replacing a Phrase control-flow FX invalidates and restores later local context without changing bytes',()=>{
 const song=load('6.6.x');song.setInstrument(0,instrumentForSong(song, inst('SAM_TABLE')));const p=song.phrases[0];p.rows[0].instrument=0;
 replaceFX(p.rows[1], 0, new api.FX({command:0x83,value:255}));const stored=state(p.rows[1]);
 assert.equal(p.fxCommandDisplay(1,fxSlot(0)),'PLY');
 replaceFX(p.rows[0], 2, new api.FX({command:api.FX.resolveCommand('chance').value,value:0x40}));
 assert.equal(p.resolveFX(1,fxSlot(0)).status,'requires_instrument');assert.deepEqual(state(p.rows[1]),stored);
 replaceFX(p.rows[0], 2, new api.FX({command:255,value:0}));assert.equal(p.fxCommandDisplay(1,fxSlot(0)),'PLY');assert.deepEqual(state(p.rows[1]),stored);
});
