'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {Groove,readSong,M8ValidationError}=require('../dist/src');
const {grooveSelectorOf}=require('../dist/src/models');
const {root}=require('../scripts/source.cjs');
test('step edits recompute sequential pairs while updating retained collections and preserving adjacent steps',()=>{
 const g=new Groove({ppq:96,steps:Array(16).fill(null)}),original=g.steps,originalSwing=g.swing;
 for(let i=0;i<16;i++)g.setStep(i,i%2?18:5);
 assert.deepEqual(g.swing,Array(8).fill(21.7));
 assert.equal(original,g.steps);assert.equal(originalSwing,g.swing);assert.deepEqual(originalSwing,Array(8).fill(21.7));
 g.setStep(0,254);g.setStep(1,1);assert.equal(g.swing[0],99.6);
 g.setStep(14,0);assert.equal(g.swing[7],null);assert.equal(g.steps[15],18);
 g.setStep(0,null);assert.equal(g.swing[0],null);assert.equal(g.swing[1],21.7);
 assert.equal(g.ppq,96);assert.equal(g.steps.length,16);assert.equal(g.swing.length,8);
 for(const copy of [g.clone(),new Groove(g)]){copy.setStep(2,18);assert.equal(copy.swing[1],50);assert.equal(g.swing[1],21.7);}
 assert.throws(()=>{g.steps[0]=1},TypeError);assert.throws(()=>g.steps.push(1),TypeError);
 assert.throws(()=>{g.steps=[]},TypeError);assert.throws(()=>{g.swing[0]=1},TypeError);assert.throws(()=>{g.ppq=48},TypeError);
});
test('invalid JavaScript step edits fail atomically',()=>{
 const g=new Groove({ppq:24,steps:Array(16).fill(6)}),steps=g.steps,swing=g.swing;
 for(const i of [-1,16,0.5,null,undefined,'0',true,NaN,Infinity,1n,Symbol()])assert.throws(()=>g.setStep(i,6),M8ValidationError);
 for(const v of [-1,255,0.5,undefined,'6',true,NaN,Infinity,1n,Symbol(),{}])assert.throws(()=>g.setStep(0,v),M8ValidationError);
 assert.equal(g.steps,steps);assert.equal(g.swing,swing);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} edits and Song copies preserve unknown PPQ and source bytes`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);bytes[0x1b6a6]=255;
 const song=readSong(bytes),g=song.grooves[0];g.setStep(0,5);g.setStep(1,18);
 assert.equal(g.ppq,undefined);assert.equal(grooveSelectorOf(g),255);assert.equal(g.swing[0],21.7);
 for(const copy of [song.clone(),new (require('../dist/src').Song)(song)]){
  assert.equal(grooveSelectorOf(copy.grooves[0]),255);assert.equal(copy.grooves[0].ppq,undefined);
  assert.deepEqual(copy.grooves[0].steps,g.steps);copy.grooves[0].setStep(0,18);
  assert.equal(copy.grooves[0].swing[0],50);assert.equal(g.swing[0],21.7);
  if(copy.metadata.source)assert.deepEqual(Buffer.from(copy.metadata.source.bytes),bytes);
 }
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);
});
test('editing a fixture reproduces recorded swing edge cases',()=>{
 const load=name=>readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/${name}.m8s`)).grooves[0];
 const g=load('PPQ_A');
 for(const name of ['SWING_ZERO_A','SWING_ZERO_B','SWING_UNSET','SWING_AFTER','SWING_96']){
  const expected=load(name);expected.steps.forEach((v,i)=>g.setStep(i,v));
  assert.deepEqual(g.steps,expected.steps);assert.deepEqual(g.swing,expected.swing);assert.equal(g.ppq,24);
 }
});

test('PPQ conversion reproduces the captured increase and decrease fixtures',()=>{
 const load=name=>readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/${name}.m8s`)).grooves[0];
 for(const [from,to] of [['PPQ_A','PPQ_B'],['PPQ_B','PPQ_C'],['PPQ_C','PPQ_D'],['PPQ_DOWN_A','PPQ_DOWN_B'],['PPQ_UP_A','PPQ_UP_B']]){
  const g=load(from),expected=load(to),steps=g.steps,swing=g.swing,original=[...steps];
  g.setPPQ(expected.ppq);assert.deepEqual(g.steps,expected.steps);assert.deepEqual(g.swing,expected.swing);
  assert.equal(g.ppq,expected.ppq);assert.equal(grooveSelectorOf(g),grooveSelectorOf(expected));assert.equal(g.steps,steps);assert.equal(g.swing,swing);
  for(const copy of [g.clone(),new Groove(g)]){assert.equal(copy.ppq,g.ppq);assert.equal(grooveSelectorOf(copy),grooveSelectorOf(g));copy.setStep(0,17);assert.notEqual(copy.steps[0],g.steps[0]);}
 }
});
test('multi-transition conversion retains intermediate rounding and lost overflow',()=>{
 // 5 -> 2 -> 1 -> 0 differs from rounding 5/8 directly to 1.
 const g=new Groove({ppq:192,steps:[5,7,...Array(14).fill(null)]});g.setPPQ(24);
 assert.deepEqual(g.steps.slice(0,2),[0,1]);assert.equal(g.ppq,24);
 const up=new Groove({ppq:24,steps:[127,128,0,null,1,...Array(11).fill(null)]});up.setPPQ(192);
 assert.deepEqual(up.steps.slice(0,5),[null,null,0,null,8]);up.setPPQ(24);
 assert.deepEqual(up.steps.slice(0,5),[null,null,0,null,1]);
 const steps=up.steps,swing=up.swing;up.setPPQ(24);assert.equal(up.steps,steps);assert.equal(up.swing,swing);
});
test('invalid PPQ conversion targets leave state unchanged in JavaScript',()=>{
 const g=new Groove({ppq:48,steps:Array(16).fill(7)}),steps=g.steps,swing=g.swing;
 for(const v of [undefined,null,0,1,25,255,24.5,'48',true,NaN,Infinity,1n,Symbol(),{}])assert.throws(()=>g.setPPQ(v),M8ValidationError);
 assert.equal(g.ppq,48);assert.equal(grooveSelectorOf(g),1);assert.equal(g.steps,steps);assert.equal(g.swing,swing);
});
for(const version of ['6.5.x','6.6.x'])test(`${version} Song PPQ conversion is isolated and unknown-source rejection is lossless`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${version}/songs/DEFAULT.m8s`);bytes[0x1b6a7]=255;
 const song=readSong(bytes),original=song.clone(),g=song.grooves[0],unknown=song.grooves[1],steps=unknown.steps,swing=unknown.swing;
 g.setPPQ(192);assert.equal(original.grooves[0].ppq,24);assert.equal(g.ppq,192);
 for(const ppq of [24,48,96,192])assert.throws(()=>unknown.setPPQ(ppq),M8ValidationError);
 assert.equal(unknown.steps,steps);assert.equal(unknown.swing,swing);assert.equal(grooveSelectorOf(unknown),255);
 const copy=song.clone();assert.equal(copy.grooves[0].ppq,192);copy.grooves[0].setPPQ(48);assert.equal(g.ppq,192);
 assert.equal(copy.grooves[1].ppq,undefined);assert.equal(grooveSelectorOf(copy.grooves[1]),255);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),bytes);if(copy.metadata.source)assert.deepEqual(Buffer.from(copy.metadata.source.bytes),bytes);
 for(let i=1;i<32;i++){assert.deepEqual(song.grooves[i].steps,original.grooves[i].steps);assert.equal(grooveSelectorOf(song.grooves[i]),grooveSelectorOf(original.grooves[i]));}
});
