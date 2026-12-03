'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const api = require('../dist/src');
const {root} = require('../scripts/source.cjs');
const song = api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/DEFAULT.m8s`));

// Every formerly broad replacement catch must preserve its inner validation error.
const boundaries = [
  ...[['scales','Scale'],['grooves','Groove'],['eqs','EQ'],['chains','Chain'],['phrases','Phrase'],['tables','Table']]
    .map(([bank,name]) => ({context:'Song', path:[bank,0], C:api[name],
      get:()=>song[bank][0], replace:value=>song[`set${name}`](0,value),
      snapshot:()=>[song[bank], ...song[bank]], inner: ['Phrase','Table'].includes(name) ? name : `${name}.clone`})),
  ...['Chain','Phrase','Table'].map(name => {
    const owner = song[{Chain:'chains',Phrase:'phrases',Table:'tables'}[name]][0];
    return {context:name,path:['rows',0],C:api[`${name}Row`],get:()=>owner.rows[0],
      replace:value=>owner.setRow(0,value),snapshot:()=>[owner.rows,...owner.rows],inner:`${name}Row.clone`};
  }),
  ...['Phrase','Table'].flatMap(name=>['fx1','fx2','fx3'].map(slot=>{
    const row = song[name==='Phrase'?'phrases':'tables'][0].rows[0];
    return {context:`${name}Row`,path:[slot],C:api.FX,get:()=>row[slot],replace:value=>{row[slot]=value;},
      snapshot:()=>[row.fx1,row.fx2,row.fx3],inner:'FX.clone'};
  }))
];
function unchanged(before, boundary) {
  const after=boundary.snapshot(); assert.equal(after.length,before.length);
  after.forEach((value,i)=>assert.equal(value,before[i]));
}
for (const b of boundaries) test(`${b.context}.${b.path.join('.')} preserves authenticity failure cause and rejects atomically`,()=>{
  const before=b.snapshot(), forged=Object.create(b.C.prototype);
  assert.throws(()=>b.replace(forged),error=>{
    assert.ok(error instanceof api.M8ValidationError);
    assert.equal(error.context,b.context); assert.deepEqual(error.path,b.path);
    assert.ok(error.cause instanceof api.M8ValidationError);
    assert.equal(error.cause.context,b.inner); assert.deepEqual(error.cause.path,[]);
    assert.equal(error.expected,error.cause.expected);
    return true;
  });
  unchanged(before,b);
});

// Genuine subclasses exercise caller-controlled getters, without bypassing branding
// or changing clone methods. Arm only after successful construction.
function throwingCopy(C, property, args) {
  let armed=false, failure;
  class Source extends C {}
  Object.defineProperty(Source.prototype,property,{get(){
    if(armed) throw failure;
    return Reflect.get(C.prototype,property,this);
  }});
  const source=new Source(...args);
  return {source, failWith(value){armed=true;failure=value;}};
}
const getterCases = [
  ...[['scales','Scale','name'],['grooves','Groove','steps'],['eqs','EQ','lowBand']].map(([bank,name,property])=>({
    b:boundaries.find(b=>b.path[0]===bank),property,args:[song[bank][0]]
  })),
  ...['Chain','Phrase','Table'].map(name=>({
    b:boundaries.find(b=>b.context===name),property:name==='Phrase'?'instrument':'transpose',
    args:[song[{Chain:'chains',Phrase:'phrases',Table:'tables'}[name]][0].rows[0]]
  })),
  ...boundaries.filter(b=>b.C===api.FX).map(b=>({b,property:'command',args:[{command:0,value:0}]}))
];
for(const {b,property,args} of getterCases)test(`${b.context}.${b.path.join('.')} preserves caller exceptions and nested validation causes`,()=>{
  const copy=throwingCopy(b.C,property,args),before=b.snapshot();
  for(const failure of [new TypeError('caller TypeError'),new Error('caller Error'),Symbol('caller value')]){
    copy.failWith(failure);
    assert.throws(()=>b.replace(copy.source),error=>error===failure);
    unchanged(before,b);
  }
  const rootCause=new Error('original cause');
  const inner=new api.M8ValidationError('Caller',['field',2],'a valid caller value',{cause:rootCause});
  copy.failWith(inner);
  assert.throws(()=>b.replace(copy.source),error=>{
    assert.ok(error instanceof api.M8ValidationError);
    assert.equal(error.context,b.context);
    const nestedBand=b.C===api.EQ;
    assert.deepEqual(error.path,[...b.path,...(nestedBand?['lowBand']:[]),...inner.path]);
    const original=nestedBand?error.cause.cause:error.cause;
    if(nestedBand) {
      assert.ok(error.cause instanceof api.M8ValidationError);
      assert.equal(error.cause.context,'EQ');
      assert.deepEqual(error.cause.path,['lowBand',...inner.path]);
    }
    assert.equal(original,inner);assert.equal(original.cause,rootCause);
    assert.equal(error.expected,inner.expected);return true;
  });
  unchanged(before,b);
});

for(const [bank,C,field] of [['scales',api.Scale,'name'],['eqs',api.EQ,'lowBand']])test(`Song ${bank} constructor copying also preserves caller exceptions`,()=>{
  const {scale,key,metadata,...rest}=song;
  const before=song[bank][0], copy=throwingCopy(C,field,[before]);
  const failure=new TypeError('caller constructor getter');copy.failWith(failure);
  assert.throws(()=>fixtureConstruct(api.Song, {...rest,key:key.value,[bank]:[copy.source,...song[bank].slice(1)]}),e=>e===failure);
  assert.equal(song[bank][0],before);
});
