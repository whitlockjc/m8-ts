'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {FX,TableRow,PhraseRow,Table,Phrase,M8ValidationError}=require('../dist/src');
const options=()=>({fx1:{command:255,value:0},fx2:new FX({command:254,value:255}),fx3:{command:0,value:128}});
for(const C of [TableRow,PhraseRow])test(`${C.name} exposes only named FX properties with strict copied setters and constructor inputs`,()=>{
 const fields=C===TableRow?{transpose:255,volume:null}:{note:255,instrument:null,volume:null};
 const input={...fields,...options()},row=new C(input);
 assert.equal('fx' in row,false);assert.equal('setFX' in row,false);
 assert.deepEqual(Object.keys(row).filter(x=>x.startsWith('fx')),['fx1','fx2','fx3']);
 for(const slot of ['fx1','fx2','fx3']){
  assert.ok(row[slot] instanceof FX);assert.notEqual(row[slot],input[slot]);
  for(const bad of [null,undefined,{},[],{command:0,value:0},Object.create(FX.prototype)]){const before=row[slot];assert.throws(()=>{row[slot]=bad},e=>e instanceof M8ValidationError&&diagnosticLocation(e)===`${C.name}.${slot}`);assert.equal(row[slot],before);}
  const source=new FX({command:254,value:255});row[slot]=source;assert.notEqual(row[slot],source);row[slot].value=0;assert.equal(source.value,255);
  assert.throws(()=>{delete row[slot]},TypeError);
 }
 for(const slot of ['fx1','fx2','fx3']){const missing={...fields,...options()};delete missing[slot];assert.equal(new C(missing)[slot].command,null);}
 assert.throws(()=>new C({...fields,fx:[{command:0,value:0},{command:0,value:0},{command:0,value:0}]}),M8ValidationError);
 assert.throws(()=>new C({...fields,...options(),fx:[]}),M8ValidationError);
 assert.throws(()=>{row.fx4=new FX({command:0,value:0})},TypeError);
 const clone=row.clone();for(const slot of ['fx1','fx2','fx3'])assert.notEqual(clone[slot],row[slot]);
});
test('container selectors accept only fx1/fx2/fx3 and preserve row validation',()=>{
 const t=new Table({rows:Array.from({length:16},()=>({transpose:0,volume:null,...options()}))});
 const p=new Phrase({rows:Array.from({length:16},()=>({note:255,instrument:null,volume:null,...options()}))});
 for(const c of [t,p])for(const method of ['resolveFX','fxCommandDisplay']){
  for(const slot of ['fx1','fx2','fx3'])assert.doesNotThrow(()=>c[method](0,slot));
  for(const slot of [0,1,2,3,'0','FX1','fx0','fx4',null,undefined,{},Symbol()])assert.throws(()=>c[method](0,slot),M8ValidationError);
  for(const row of [-1,16,'0',null,0.5,NaN])assert.throws(()=>c[method](row,'fx1'),M8ValidationError);
 }
});
