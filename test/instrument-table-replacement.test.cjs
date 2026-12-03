'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
"use strict";
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=p=>api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/${p}_TABLE.m8i`));
const state=t=>t.rows.map(r=>({transpose:r.transpose,volume:r.volume,fx:['fx1','fx2','fx3'].map(k=>[r[k].command,r[k].value])}));
for(const prefix of ['SAM','WAV','MAC','FM','HYP','EXT','MID'])test(`${prefix} table assignment copies all rows and FX and preserves other controls`,()=>{
 const target=load(prefix),source=load('SAM'),input=source.table,prior=target.table,priorRows=prior.rows;
 input.rows[0].fx1.command=0x83;input.rows[0].fx2.command=0x93;input.rows[0].fx3.command=254;
 const keys=['metadata','parameters','modulators','filter','amplifier','mixer','name','transpose','tableTick','eqIndex'],before=keys.map(k=>target[k]),stored=state(input);
 target.table=input;const installed=target.table;
 assert.equal(installed.instrument,target);assert.equal(input.instrument,source);assert.notEqual(installed,input);assert.notEqual(installed,prior);assert.deepEqual(state(installed),stored);
 for(let n=0;n<16;n++){assert.notEqual(installed.rows[n],input.rows[n]);for(const k of ['fx1','fx2','fx3'])assert.notEqual(installed.rows[n][k],input.rows[n][k]);}
 for(const slot of ['fx1','fx2','fx3'])assert.deepEqual(installed.resolveFX(0,slot),input.resolveFX(0,slot,target));
 input.rows[0].fx1.value=(installed.rows[0].fx1.value+1)%256;priorRows[0].transpose=(installed.rows[0].transpose+1)%256;assert.deepEqual(state(installed),stored);
 target.table=installed;assert.notEqual(target.table,installed);assert.deepEqual(state(target.table),stored);
 for(const bad of [null,undefined,{},[],true,1,'table',{rows:input.rows},Object.create(api.Table.prototype),target.parameters]){
  const current=target.table;assert.throws(()=>{target.table=bad},e=>e instanceof api.M8ValidationError&&diagnosticLocation(e)===`${target.constructor.name}.table`);assert.equal(target.table,current);
 }
 keys.forEach((k,n)=>assert.equal(target[k],before[n]));
 const copy=target.clone();assert.notEqual(copy.table,target.table);assert.equal(copy.table.instrument,copy);assert.deepEqual(state(copy.table),stored);copy.table.rows[0].transpose=(target.table.rows[0].transpose+1)%256;assert.notEqual(copy.table.rows[0].transpose,target.table.rows[0].transpose);
});
test('replacement uses destination modulator context live and leaves NONE unsupported',()=>{
 const source=load('SAM'),target=load('WAV');source.table.rows[0].fx1.command=0x83;source.table.rows[0].fx2.command=0x93;
 target.setModulator(0,0,128,new api.AHDEnvelopeParameters({attack:0,hold:0,decay:0}));target.table=source.table;
 assert.equal(source.table.fxCommandDisplay(0,'fx1'),'PLY');assert.notEqual(target.table.fxCommandDisplay(0,'fx1'),'PLY');assert.equal(target.table.fxCommandDisplay(0,'fx2'),'AT1');
 target.setModulator(0,0,128,new api.LFOParameters({oscillator:0,trigger:0,frequency:0}));assert.notEqual(target.table.fxCommandDisplay(0,'fx2'),'AT1');assert.equal(target.table.rows[0].fx2.command,0x93);
 const none=fixtureConstruct(api.None, {name:'NONE'});assert.equal(none.table,null);assert.throws(()=>{none.table=source.table},TypeError);assert.equal(none.table,null);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} embedded replacement preserves stored outliers and shares Song tables`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`),song=api.readSong(bytes);
 const raw=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);raw[0xe6]=254;
 const input=api.readInstrument(raw).table;input.rows[0].fx1.command=254;input.rows[0].fx1.value=255;
 const target=song.setInstrument(0,instrumentForSong(song, load('WAV'))),bank=song.tables[0],bankState=state(bank),mappings=song.midiMappings;
 target.table=input;assert.equal(target.table.instrument,target);assert.equal(song.tables[0],target.table);assert.notEqual(song.tables[0],bank);assert.deepEqual(state(bank),bankState);assert.equal(song.midiMappings,mappings);
 for(const copy of [target,target.clone(),song.clone().instruments[0],fixtureConstruct(api.Song, song).instruments[0]]){
  assert.equal(copy.table.instrument,copy);assert.deepEqual(state(copy.table),state(input));assert.equal(copy.table.rows[0].volume,254);assert.throws(()=>{copy.table.rows[0].volume=254},api.M8ValidationError);
 }
 target.table=song.tables[0];assert.equal(target.table.instrument,target);assert.equal(bank.instrument,target);assert.notEqual(target.table,bank);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
