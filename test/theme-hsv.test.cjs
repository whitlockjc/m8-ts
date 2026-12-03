'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Color,readTheme,M8ValidationError}=require('../dist/src');
const load=(range,name)=>readTheme(fs.readFileSync(`${root}/fixtures/${range}/themes/${name}.m8t`));
const triple=hex=>Object.fromEntries(['h','s','v'].map((k,i)=>[k,parseInt(hex.slice(i*2,i*2+2),16)]));
const rgb=c=>[c.r,c.g,c.b];
// Direct transcriptions from the firmware 6.6.3C captures, in schema role order.
const captures=[
 ['6.5.x','MODIFIED',['96AA03','965331','9D3F61','8937B9','1502FE','FADCFB','65FAFA','7FF9F9','6AF8F7','8237BB','7CF7F6','2AA9F5','EAF6F3']],
 ['6.5.x','DEFAULT',['000000','965530','9D3F60','8937B8','0000FF','FADFFF','65FFFF','80FFFF','6AFFFF','8037B8','7AFFFF','2BAFFF','EBFFFF']],
 ['6.6.x','THEME_HSV_B',['000000','00FFFF','FEFFFF','2AFFFF','2BFFFF','55FFFF','55FFFF','80FFFF','80FFFF','ABFFFF','ABFFFF','D5FFFF','D5FFFF']],
];
for(const [range,name,expected] of captures)test(`${name} RGB-to-HSV matches all thirteen captured rows`,()=>{
 const colors=Object.values(load(range,name)).filter(c=>c instanceof Color);
 assert.deepEqual(colors.map(c=>c.hsv),expected.map(triple));
});
test('HSV edits match saved A, all edited B rows, and both corrected C rows',()=>{
 const c=new Color({r:0,g:0,b:0});
 c.setHSV(triple('2080C0'));assert.deepEqual(rgb(c),rgb(load('6.6.x','THEME_HSV_A').meterPeak));
 assert.deepEqual(c.hsv,triple('2080C0'));
 const b=Object.values(load('6.6.x','THEME_HSV_B')).filter(c=>c instanceof Color);
 const hues=[0,0,255,42,43,85,86,128,129,171,172,214,215];
 for(let i=1;i<13;i++){
  if(i===7)continue; // B CURSOR was unchanged; C supplies the actual H=80 edit.
  c.setHSV({h:hues[i],s:255,v:255});assert.deepEqual(rgb(c),rgb(b[i]));
 }
 const saved=load('6.6.x','THEME_HSV_C');
 c.setHSV(triple('80FFFF'));assert.deepEqual(rgb(c),rgb(saved.cursor));
 c.setHSV(triple('8080C0'));assert.deepEqual(rgb(c),rgb(saved.selection));
 assert.deepEqual(c.hsv,triple('7F80C0')); // Derived result, not a new captured C reload.
});
test('setHSV validates all channels before mutating RGB in JavaScript',()=>{
 const c=new Color({r:1,g:2,b:3});
 const invalid=[-1,256,0.5,NaN,Infinity,-Infinity,'128',null,undefined,true,{},[],1n,Symbol('bad')];
 for(const key of ['h','s','v'])for(const value of invalid){
  assert.throws(()=>c.setHSV({h:128,s:128,v:192,[key]:value}),e=>e instanceof M8ValidationError&&diagnosticLocation(e)===`Color.setHSV.${key}`);
  assert.deepEqual(rgb(c),[1,2,3]);
 }
 for(const values of [null,undefined,[],{}, {h:0,s:0}, {h:0,s:0,v:0,extra:1}]){
  assert.throws(()=>c.setHSV(values),M8ValidationError);assert.deepEqual(rgb(c),[1,2,3]);
 }
});
test('HSV snapshots are immutable and detached; clones and source bytes stay independent',()=>{
 const original=load('6.6.x','THEME_HSV_B'),copy=original.clone(),c=copy.selection;
 const bytes=copy.metadata.source.bytes, snapshot=c.hsv;
 assert.ok(Object.isFrozen(snapshot));assert.throws(()=>{snapshot.h=0},TypeError);
 assert.throws(()=>{c.hsv={h:0,s:0,v:0}},TypeError);
 const input={h:128,s:128,v:192};c.setHSV(input);input.h=0;
 assert.deepEqual(rgb(c),[95,192,191]);assert.deepEqual(snapshot,triple('80FFFF'));
 assert.deepEqual(original.selection.hsv,triple('80FFFF'));
 assert.deepEqual(copy.metadata.source.bytes,bytes);
 const clone=c.clone();clone.r=0;assert.deepEqual(rgb(c),[95,192,191]);
 c.r=192;c.g=192;c.b=192;assert.deepEqual(c.hsv,{h:0,s:0,v:192});
});
test('synthetic achromatic edits and all hue sectors remain valid byte colors',()=>{
 const c=new Color({r:1,g:2,b:3});
 for(let h=0;h<256;h++){
  for(const v of [0,1,127,255]){
   c.setHSV({h,s:0,v});assert.deepEqual(rgb(c),[v,v,v]);assert.deepEqual(c.hsv,{h:0,s:0,v});
  }
  for(const s of [0,1,127,128,254,255])for(const v of [0,1,127,192,254,255]){
   c.setHSV({h,s,v});assert.ok(rgb(c).every(n=>Number.isInteger(n)&&n>=0&&n<=255));
   assert.equal(Math.max(...rgb(c)),v);
  }
 }
});
