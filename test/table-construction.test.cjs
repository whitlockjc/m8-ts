'use strict';
const {fxs, fxInputs, fxSlot} = require('./named-fx-helpers.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const options=()=>({transpose:0,volume:null,...fxInputs(Array.from({length:3},()=>({command:255,value:0})))});
test('explicit TableRow options reject extraneous controls and invalid collections',()=>{
 for(const input of [null,[],{...options(),raw:{}},{...options(),note:1}])
  assert.throws(()=>new api.TableRow(input),api.M8ValidationError);
 for(const rows of [[],Array(16),Array(15).fill(options())])assert.throws(()=>new api.Table({rows}),api.M8ValidationError);
 assert.throws(()=>new api.Table({rows:Array(16).fill(options()),raw:{}}),api.M8ValidationError);
});
test('Table rows independently own inputs and preserve arbitrary FX command bytes',()=>{
 const input=options();input.fx1={command:254,value:254};const r=new api.TableRow(input),t=new api.Table({rows:Array(16).fill(r)});
 fxs(input)[0].value=0;fxs(r)[0].value=1;fxs(t.rows[0])[0].value=2;
 assert.equal(fxs(t.rows[1])[0].value,254);assert.equal(fxs(t.rows[0])[0].command,254);
 assert.throws(()=>t.rows.pop(),TypeError);assert.throws(()=>{delete r.fx3},TypeError);
 const copy=t.clone();copy.rows[0].transpose=1;assert.equal(t.rows[0].transpose,0);
});
test('existing TableRow copy inputs retain stored volume outliers and owner context',()=>{
 const b=fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_TABLE.m8i`);b[0xe6]=254;
 const instrument=api.readInstrument(b),table=instrument.table,row=table.rows[0];
 for(const copy of [row.clone(),new api.TableRow(row),new api.Table({rows:table.rows}).rows[0],table.clone().rows[0]])assert.equal(copy.volume,254);
 assert.equal(table.clone().instrument,instrument);assert.deepEqual(table.clone().resolveFX(0,fxSlot(0)),table.resolveFX(0,fxSlot(0)));
 assert.throws(()=>new api.TableRow({...row}),api.M8ValidationError);
});
