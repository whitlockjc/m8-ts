'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const state=t=>t.rows.map(r=>({transpose:r.transpose,volume:r.volume,fx:[r.fx1,r.fx2,r.fx3].map(f=>[f.command,f.value])}));
for(const range of ['6.5.x','6.6.x'])test(`${range}: default Tables match standalone Instrument and Song fixtures`,()=>{
 const instrument=api.readInstrument(fs.readFileSync(`${root}/fixtures/${range}/instruments/SAM_DEFAULT.m8i`));
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`));
 const table=new api.Table();assert.deepEqual(state(table),state(instrument.table));assert.deepEqual(state(table),state(song.tables[0]));
 const before=api.writeInstrument(instrument);instrument.table=table;assert.deepEqual(api.writeInstrument(instrument),before);
 const beforeSong=api.writeSong(song);song.setTable(0,table);assert.deepEqual(api.writeSong(song),beforeSong);
});
test('partial FX/rows complete undefined only, preserving explicit null and zero',()=>{
 assert.deepEqual({...new api.FX()},{command:null,value:0});
 assert.deepEqual({...new api.FX({command:0})},{command:0,value:0});
 assert.deepEqual({...new api.FX({value:23,command:undefined})},{command:null,value:23});
 const r=new api.TableRow({volume:0,fx1:{value:23}});assert.equal(r.transpose,0);assert.equal(r.volume,0);assert.equal(r.fx1.command,null);assert.equal(r.fx1.value,23);assert.equal(r.fx2.value,0);
 assert.equal(new api.TableRow({volume:null}).volume,null);
 for(const input of [null,[],{transpose:null},{volume:128},{fx1:null},{fx1:{value:null}},{extra:1}])assert.throws(()=>new api.TableRow(input),api.M8ValidationError);
 for(const input of [null,[],{value:null},{value:256},{extra:1}])assert.throws(()=>new api.FX(input),api.M8ValidationError);
});
test('Table defaults own all rows/FX and supplied collections remain complete and fixed',()=>{
 const a=new api.Table(),b=new api.Table();a.rows[0].fx1.value=42;assert.equal(a.rows[0].fx2.value,0);assert.equal(a.rows[1].fx1.value,0);assert.equal(b.rows[0].fx1.value,0);
 const partial=new api.Table({rows:Array.from({length:16},()=>({volume:0}))});assert.equal(partial.rows[15].volume,0);assert.equal(partial.rows[15].fx3.command,null);
 for(const rows of [null,[],Array(16),Array(16).fill(undefined),Array(15).fill({})])assert.throws(()=>new api.Table({rows}),api.M8ValidationError);
 assert.throws(()=>a.rows.pop(),TypeError);const clone=a.clone();clone.rows[0].fx1.value=7;assert.equal(a.rows[0].fx1.value,42);
});
