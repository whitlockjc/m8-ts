'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
 const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Color,Theme,readTheme,M8ValidationError,display}=require('../dist/src');
const load=(range='6.5.x',name='MODIFIED')=>readTheme(fs.readFileSync(`${root}/fixtures/${range}/themes/${name}.m8t`));
const expected={background:'010203',textEmpty:'212931',textInfo:'495161',textDefault:'91B1B9',textValue:'FEFDFC',textTitles:'FB2241',playMarkers:'04FA62',cursor:'05F9F8',selection:'06F781',scopeSlider:'92BABB',meterLow:'07F6E1',meterMid:'F5F452',meterPeak:'F30882'};
test('domain colors match all 39 captured MODIFIED components',()=>{
 const theme=load();assert.deepEqual(Object.keys(theme).filter(k=>k!=='metadata'),Object.keys(expected));
 for(const [role,hex] of Object.entries(expected)){
  const c=theme[role],parts=hex.match(/../g);
  assert.ok(c instanceof Color);assert.equal('hex' in c,false);
  assert.deepEqual([c.r,c.g,c.b],parts.map(x=>parseInt(x,16)));
  assert.deepEqual([display.hex(c.r),display.hex(c.g),display.hex(c.b)],parts);
  assert.equal('display' in c,false);
  for(const key of ['rDisplay','gDisplay','bDisplay'])assert.equal(key in c,false);
 }
});
for(const range of ['6.5.x','6.6.x'])test(`${range} loaded Theme supports RGB edits without altering original bytes`,()=>{
 const theme=load(range,'DEFAULT'),bytes=theme.metadata.source.bytes,c=theme.background;
 for(const channel of ['r','g','b'])for(const value of [0,15,16,255]){
  c[channel]=value;assert.equal(display.hex(c[channel]),value.toString(16).toUpperCase().padStart(2,'0'));
  assert.equal(typeof c[channel],'number');
 }
 assert.deepEqual([c.r,c.g,c.b],[255,255,255]);assert.deepEqual(theme.metadata.source.bytes,bytes);
 theme.background=theme.cursor;assert.notEqual(theme.background,theme.cursor);assert.deepEqual(theme.background,theme.cursor);
 assert.throws(()=>{delete theme.background},TypeError);
 assert.throws(()=>{theme.extra=c},TypeError);
 assert.throws(()=>{theme.colors={}},TypeError);
 for(const key of ['rDisplay','gDisplay','bDisplay','hex'])assert.throws(()=>{c[key]='bad'},TypeError);
});
test('RGB constructors and setters reject wrong types, fractions and bounds atomically',()=>{
 const c=new Color({r:1,g:2,b:3});
 for(const key of ['r','g','b'])for(const value of [-1,256,0.5,NaN,Infinity,-Infinity,'1',null,undefined,1n,Symbol('bad'),{},true]){
  const before=JSON.stringify(c);
  for(const run of [()=>{c[key]=value},()=>new Color({r:1,g:2,b:3,[key]:value})])
   assert.throws(run,e=>e instanceof M8ValidationError&&diagnosticLocation(e)===`Color.${key}`);
  assert.equal(JSON.stringify(c),before);
 }
 for(const value of [null,undefined,[],{}, {r:1,g:2,b:3,hex:'#010203'}])assert.throws(()=>new Color(value),M8ValidationError);
});
test('Theme and Color clones own independent editing state and preserve provenance',()=>{
 const original=load(),copy=original.clone(),fresh=new Theme(original);
 assert.deepEqual(copy,original);assert.deepEqual(copy.metadata,original.metadata);
 assert.equal(fresh.metadata.source,undefined);
 for(const key of Object.keys(original).filter(k=>k!=='metadata')){
  assert.notEqual(copy[key],original[key]);assert.notEqual(fresh[key],original[key]);
  const before=original[key].r;copy[key].r=(before+1)%256;
  assert.equal(original[key].r,before);assert.equal(fresh[key].r,before);
 }
 const c=original.background.clone(),constructed=new Color(original.background);
 c.g=99;constructed.b=88;assert.deepEqual(['r','g','b'].map(k=>original.background[k]),[1,2,3]);
 const bytes=copy.metadata.source.bytes;bytes.fill(0);assert.deepEqual(copy.metadata.source.bytes,original.metadata.source.bytes);
 const input={r:1,g:2,b:3},detached=new Color(input);input.r=42;assert.equal(detached.r,1);
});

test('saved HSV edit decodes to the captured RGB while preserving all other colors',()=>{
 const baseline=load('6.5.x','DEFAULT'),edited=load('6.6.x','THEME_HSV_A');
 assert.deepEqual([edited.meterPeak.r,edited.meterPeak.g,edited.meterPeak.b],[0xc0,0xa8,0x5f]);
 for(const role of Object.keys(baseline).filter(k=>k!=='metadata'))if(role!=='meterPeak')assert.deepEqual(edited[role],baseline[role]);
});


test('Theme exposes thirteen top-level Colors and defaults omitted roles and validates supplied RGB construction inputs',()=>{
 const source=load(),roles=Object.keys(expected);
 assert.equal('colors' in source,false);
 const inputs=Object.fromEntries(roles.map(k=>[k,{r:source[k].r,g:source[k].g,b:source[k].b}]));
 const created=new Theme(inputs);
 for(const role of roles){
  assert.ok(created[role] instanceof Color);
  assert.equal('hex' in created[role],false);assert.equal('display' in created[role],false);
  assert.deepEqual(created[role],source[role]);assert.notEqual(created[role],source[role]);
  const missing={...inputs};delete missing[role];assert.deepEqual(new Theme(missing)[role],load('6.5.x','DEFAULT')[role]);
  assert.throws(()=>new Theme({...inputs,[role]:null}),M8ValidationError);
  assert.throws(()=>new Theme({...inputs,[role]:{...inputs[role],hex:'#000000'}}),M8ValidationError);
  assert.throws(()=>new Theme({...inputs,[role]:{...inputs[role],r:256}}),M8ValidationError);
 }
 inputs.background.r=99;assert.notEqual(created.background.r,99);
 assert.throws(()=>new Theme({colors:inputs}),M8ValidationError);
 assert.throws(()=>new Theme({...inputs,extra:source.cursor}),M8ValidationError);
});
