'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {catalogs,enumValue}=require('../dist/src/values');
const load=(name)=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${name}_TABLE.m8i`));
function phrase(instruments=[], changes={}) {
 return new api.Phrase({rows:Array.from({length:16},(_,index)=>({
  note:255,volume:null,instrument:null,
  ...fxInputs(Array.from({length:3},()=>({command:255,value:0}))),...changes[index],
 }))},instruments);
}
test('shared, missing-context and unknown codes are distinct and lossless in both containers',()=>{
 const sampler=load('SAM'),table=new api.Table(sampler.table),p=phrase();
 for(const container of [table,p]) {
  const fx=fxs(container.rows[0])[0];
  for(let byte=0;byte<256;byte++) { fx.command=byte; fx.value=255-byte;container.resolveFX(0,fxSlot(0));assert.equal(fx.command,byte===255?null:byte);assert.equal(fx.value,255-byte); }
  fx.command=0;assert.equal(container.resolveFX(0,fxSlot(0)).command.label,'ARP');
  fx.command=0x83;assert.deepEqual(container.resolveFX(0,fxSlot(0)),{status:'requires_instrument',value:0x83});
  assert.equal(container.resolveFX(0,fxSlot(0),sampler).command.label,'PLY');
  assert.equal(container.resolveFX(0,fxSlot(0)).status,'requires_instrument');
  fx.command=0x93;assert.equal(container.resolveFX(0,fxSlot(0)).status,'requires_instrument');
  fx.command=0xfe;assert.deepEqual(container.resolveFX(0,fxSlot(0)),{status:'unrecognized',value:0xfe});
  assert.equal(container.resolveFX(0,fxSlot(0),sampler).status,'unrecognized');
  fx.command=255;assert.equal(container.resolveFX(0,fxSlot(0)).status,'unset');
  fx.command=0x42;assert.equal(container.resolveFX(0,fxSlot(0)).command.label,'EQI');
 }
});
test('Table override is temporary; detached bytes have no contextual identity',()=>{
 const sampler=load('SAM'),wav=load('WAV'),table=sampler.table,fx=fxs(table.rows[0])[0];fx.command=0x83;
 assert.equal(table.resolveFX(0,fxSlot(0)).command.label,'PLY');
 assert.notEqual(table.resolveFX(0,fxSlot(0),wav).command.label,'PLY');
 assert.equal(table.resolveFX(0,fxSlot(0)).command.label,'PLY');
 assert.equal(table.instrument,sampler);assert.equal('instrument' in fx,false);
 const copy=new api.Table(table);assert.equal(copy.resolveFX(0,fxSlot(0)).status,'requires_instrument');
 assert.deepEqual(fx.clone(),fx);assert.equal('resolveCommand' in fx,false);assert.equal(typeof fx.setCommand,'function');
});
test('Phrase follows explicit cells and local carry, never incoming or absent bank state',()=>{
 const sampler=load('SAM');const p=phrase([sampler],{1:{instrument:0},4:{instrument:1}});
 for(const row of p.rows)fxs(row)[0].command=0x83;
 assert.equal(p.resolveFX(0,fxSlot(0)).status,'requires_instrument');
 for(const row of [1,2,3])assert.equal(p.resolveFX(row,fxSlot(0)).command.label,'PLY');
 assert.equal(p.resolveFX(4,fxSlot(0)).status,'requires_instrument');
 assert.equal(new api.Phrase(p).resolveFX(1,fxSlot(0)).status,'requires_instrument');
 assert.equal(p.resolveFX(0,fxSlot(0),sampler).command.label,'PLY');
 const none=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/NONE_DEFAULT.m8i`));
 const empty=phrase([none],{0:{instrument:0}});fxs(empty.rows[0])[0].command=0x83;
 assert.equal(empty.resolveFX(0,fxSlot(0)).status,'requires_instrument');
});
test('Phrase invalidates ambiguous row ordering and carry on every conservative barrier',()=>{
 const sampler=load('SAM');
 for(const label of ['INS','CHA','NTH','RND','RNL','HOP','SNG','DEL','REP']){
  const entry=Object.entries(catalogs.sequencing_6_5_0_fx_command).find(([,v])=>v.label===label);
  const p=phrase([sampler],{0:{instrument:0},3:{instrument:0}});
  for(const row of p.rows)fxs(row)[0].command=0x83;
  fxs(p.rows[1])[2].command=Number(entry[0]);
  assert.equal(p.resolveFX(0,fxSlot(0)).status,'resolved',label);
  for(const row of [1,2])assert.equal(p.resolveFX(row,fxSlot(0)).status,'requires_instrument',label);
  assert.equal(p.resolveFX(3,fxSlot(0)).status,'resolved',label);
  assert.equal(p.resolveFX(1,fxSlot(0),sampler).status,'resolved',label);
  fxs(p.rows[1])[2].command=255;assert.equal(p.resolveFX(2,fxSlot(0)).status,'resolved');
 }
});
test('resolution validates indices and context in JavaScript and returns frozen results',()=>{
 const i=load('SAM');
 for(const container of [i.table,phrase()]){
  for(const row of [-1,16,0.5,NaN,'0',null,undefined])assert.throws(()=>container.resolveFX(row,fxSlot(0)),api.M8ValidationError);
  for(const slot of [-1,3,0.5,NaN,'0',null,undefined])assert.throws(()=>container.resolveFX(0,fxSlot(slot)),api.M8ValidationError);
  for(const context of [null,{},'sampler',0])assert.throws(()=>container.resolveFX(0,fxSlot(0),context),api.M8ValidationError);
  fxs(container.rows[0])[0].command=0;
  const result=container.resolveFX(0,fxSlot(0));assert.ok(Object.isFrozen(result));assert.ok(Object.isFrozen(result.command));
 }
 for(const byte of [-1,256,NaN,0.5,'0'])assert.throws(()=>new api.FX({command:byte,value:0}),api.M8ValidationError);
});
test('Song Phrase resolution uses the actual current bank, including after copying a Song',()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/6.5.x/songs/INST_MODS_FX.m8s`));
 const copy=fixtureConstruct(api.Song, song);const p=copy.phrases[0],row=p.rows.findIndex(row=>row.instrument!==null);
 const instrument=copy.instruments[p.rows[row].instrument];fxs(p.rows[row])[0].command=0x93;
 for(const fx of fxs(p.rows[row]).slice(1))fx.command=255;
 instrument.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));
 assert.equal(p.resolveFX(row,fxSlot(0)).command.label,'AT1');
 instrument.setModulator(0,0,128,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));
 assert.notEqual(p.resolveFX(row,fxSlot(0)).command.label,'AT1');
 assert.notEqual(copy.instruments[0],song.instruments[0]);
});

for (const suffix of ['A','B','C']) test(`FX_CTX_${suffix}: bytes survive missing context, display and copies`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/6.6.x/songs/FX_CTX_${suffix}.m8s`);
 const song=api.readSong(bytes),p=song.phrases[0],row=p.rows[0];
 const expected=[[0x83,1],[0x93,0x10],[null,0]];
 assert.equal(row.instrument,suffix==='A'?0:null);
 assert.equal(song.instruments[0].type,suffix==='C'?'none':'sampler');
 assert.deepEqual(fxs(row).map(fx=>[fx.command,fx.value]),expected);
 for(const [slot,label] of [[0,'PLY'],[1,'AT1']]){
  const result=p.resolveFX(0,fxSlot(slot));
  assert.equal(result.status,suffix==='A'?'resolved':'requires_instrument');
  if(suffix==='A')assert.equal(result.command.label,label);
  assert.equal(fxs(row)[slot].commandDisplay(),'---'); // FX never inherits container context implicitly.
  assert.equal(p.fxCommandDisplay(0,fxSlot(slot)),(suffix==='A'?label:'---'));
 }
 assert.equal(p.fxCommandDisplay(0,fxSlot(2)),'---');
 assert.equal(p.resolveFX(0,fxSlot(2)).status,'unset');
 // Restore known context explicitly, then omit it: no retained display cache.
 const context=load('SAM');
 context.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));
 assert.equal(p.fxCommandDisplay(0,fxSlot(0),context),'PLY');assert.equal(p.fxCommandDisplay(0,fxSlot(1),context),'AT1');
 assert.equal(p.fxCommandDisplay(0,fxSlot(0)),suffix==='A'?'PLY':'---');
 assert.deepEqual(fxs(row).map(fx=>[fx.command,fx.value]),expected);
 // Complete-value construction and copying must not reject unresolved FX.
 const detached=new api.Phrase(p);
 assert.equal(detached.fxCommandDisplay(0,fxSlot(0)),'---');
 assert.deepEqual(fxs(detached.rows[0]).map(fx=>[fx.command,fx.value]),expected);
 const copy=fixtureConstruct(api.Song, song);
 assert.deepEqual(fxs(copy.phrases[0].rows[0]).map(fx=>[fx.command,fx.value]),expected);
 for(const fx of fxs(row)){const copied=fx.clone();assert.equal(copied.command,fx.command);assert.equal(copied.value,fx.value);}
 fxs(row)[0].command=0xfe;fxs(row)[0].value=0xff;
 assert.equal(p.resolveFX(0,fxSlot(0)).status,'unrecognized');assert.equal(p.fxCommandDisplay(0,fxSlot(0)),'---');
 assert.equal(fxs(row)[0].command,0xfe);assert.equal(fxs(row)[0].value,0xff);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
 assert.deepEqual(fxs(copy.phrases[0].rows[0]).map(fx=>[fx.command,fx.value]),expected);
});
test('Table display distinguishes stored unset from unavailable names through resolution, never rewriting either',()=>{
 const owner=load('SAM'),table=new api.Table(owner.table),fx=fxs(table.rows[0])[0];
 for(let command=0;command<256;command++){
  const raw=new api.FX({command,value:255-command});
  fx.command=raw.command;fx.value=raw.value;
  table.fxCommandDisplay(0,fxSlot(0));table.fxCommandDisplay(0,fxSlot(0),owner);
  assert.equal(fx.command,command===255?null:command);assert.equal(fx.value,255-command);
 }
 fx.value=1;fx.command=0x83;
 assert.equal(table.fxCommandDisplay(0,fxSlot(0)),'---');assert.equal(table.resolveFX(0,fxSlot(0)).status,'requires_instrument');
 assert.equal(table.fxCommandDisplay(0,fxSlot(0),owner),'PLY');assert.equal(table.fxCommandDisplay(0,fxSlot(0)),'---');
 fx.command=0xff;assert.equal(table.fxCommandDisplay(0,fxSlot(0)),'---');assert.equal(table.resolveFX(0,fxSlot(0)).status,'unset');
 fx.command=0xfe;assert.equal(table.fxCommandDisplay(0,fxSlot(0)),'---');assert.equal(table.resolveFX(0,fxSlot(0)).status,'unrecognized');
 const p=phrase();
 for(const container of [table,p]){
  for(const args of [[-1,0],[16,0],[0,3],[0,0,null],[0,0,{}]])
   assert.throws(()=>container.fxCommandDisplay(...args),api.M8ValidationError);
 }
});
