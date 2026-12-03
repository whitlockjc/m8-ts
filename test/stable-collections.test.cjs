'use strict';
const {instrumentForSong}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const load=()=>api.readSong(fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_REPL_A.m8s`));
function protectedCollection(collection){
 const before=collection.slice();
 assert.ok(Array.isArray(collection));assert.ok(Object.isFrozen(collection));
 for(const edit of [()=>{collection[0]=null},()=>{collection.length=0},()=>{delete collection[0]},()=>collection.push(null),()=>collection.pop(),()=>collection.shift(),()=>collection.unshift(null),()=>collection.splice(0,1),()=>collection.reverse(),()=>collection.sort(()=>0),()=>collection.fill(null),()=>collection.copyWithin(0,1),()=>Object.defineProperty(collection,'0',{value:null}),()=>Object.setPrototypeOf(collection,null),()=>{collection.extra=1}]){
  assert.throws(edit,TypeError);assert.deepEqual(collection,before);
 }
 assert.deepEqual([...collection],before);assert.deepEqual(collection.map(x=>x),before);
 assert.equal(JSON.stringify(collection),JSON.stringify(before));
}
test('all Song replacement banks stay live, fixed and independently copied',()=>{
 const song=load();
 for(const [key,method] of [['scales','setScale'],['grooves','setGroove'],['eqs','setEQ'],['chains','setChain'],['phrases','setPhrase'],['tables','setTable'],['rows','setRow'],['instruments','setInstrument']]){
  const retained=song[key],previous=retained[0],snapshot=retained.slice(),input=previous.clone();
  const installed=song[method](0,input);
  assert.equal(song[key],retained);assert.equal(retained[0],installed);assert.notEqual(installed,input);assert.notEqual(installed,previous);assert.equal(snapshot[0],previous);
  const before=retained.slice();assert.throws(()=>song[method](-1,input),api.M8ValidationError);assert.throws(()=>song[method](0,{}),api.M8ValidationError);assert.deepEqual(retained,before);
  protectedCollection(retained);
 }
 const copy=song.clone();
 for(const key of ['scales','grooves','eqs','chains','phrases','tables','rows','instruments','midiMappings']){
  assert.notEqual(copy[key],song[key]);assert.deepEqual(copy[key],song[key]);
 }
 const originals=song.phrases,cloned=copy.phrases,previous=originals[0];copy.setPhrase(0,previous);assert.equal(originals[0],previous);assert.notEqual(cloned[0],previous);
});
test('container rows keep identity, but retained replaced children stay detached',()=>{
 const song=load();
 for(const container of [song.chains[0],song.phrases[0],song.tables[0],song.instruments[0].table]){
  const rows=container.rows,previous=rows[0],copy=previous.clone(),snapshot=rows.slice();
  const installed=container.setRow(0,copy);assert.equal(container.rows,rows);assert.equal(rows[0],installed);assert.notEqual(installed,copy);assert.equal(snapshot[0],previous);
  protectedCollection(rows);const before=rows.slice();assert.throws(()=>container.setRow(0,{}),api.M8ValidationError);assert.deepEqual(rows,before);
 }
});
test('instrument replacement updates retained mappings, tables and phrase context',()=>{
 const song=load(),mappings=song.midiMappings,tables=song.tables,instruments=song.instruments,phrases=song.phrases;
 const input=mappings[0];assert.ok(input);const installed=song.setMIDIMapping(0,input);assert.equal(song.midiMappings,mappings);assert.equal(mappings[0],installed);assert.notEqual(installed,input);
 song.clearMIDIMapping(0);assert.equal(mappings[0],null);song.setMIDIMapping(0,input);
 const source=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/SAM_PARAMS.m8i`));
 song.setInstrument(0,instrumentForSong(song,source));assert.equal(song.tables,tables);assert.equal(song.instruments,instruments);assert.equal(song.phrases,phrases);assert.equal(song.midiMappings,mappings);
 assert.equal(tables[0],instruments[0].table);assert.equal(instruments[0].table.instrument,instruments[0]);
 phrases[0].rows[0].instrument=0;phrases[0].rows[0].fx1.command=0x83;assert.equal(phrases[0].fxCommandDisplay(0,'fx1'),'PLY');
 assert.equal(mappings[0],null);
 const before=mappings.slice();assert.throws(()=>song.setMIDIMapping(128,input),api.M8ValidationError);assert.deepEqual(mappings,before);
 protectedCollection(mappings);
 const mod=instruments[0].modulators,old=mod[0];const next=instruments[0].setModulator(0,0,0,old.parameters);
 assert.equal(instruments[0].modulators,mod);assert.equal(mod[0],next);assert.notEqual(next,old);assert.equal(next.instrument,instruments[0]);protectedCollection(mod);
 const prior=mod.slice();assert.throws(()=>instruments[0].setModulator(4,0,0,old.parameters),api.M8ValidationError);assert.deepEqual(mod,prior);
});
test('Groove steps and swing and FM modulation values stay live across edits',()=>{
 const groove=new api.Groove({ppq:24,steps:Array(16).fill(6)}),steps=groove.steps,swing=groove.swing;
 const snapshot=steps.slice();groove.setStep(0,12);assert.equal(steps[0],12);assert.equal(swing[0],66.6);assert.equal(snapshot[0],6);
 groove.setPPQ(48);assert.equal(groove.steps,steps);assert.equal(groove.swing,swing);assert.equal(steps[0],24);
 const before=steps.slice();assert.throws(()=>groove.setStep(0,255),api.M8ValidationError);assert.deepEqual(steps,before);protectedCollection(steps);protectedCollection(swing);
 const copy=groove.clone();copy.setStep(0,1);assert.equal(steps[0],24);assert.notEqual(copy.steps,steps);
 const fm=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/FM_PARAMS.m8i`)).parameters,values=fm.modValues;
 fm.setModValue(0,123);assert.equal(fm.modValues,values);assert.equal(values[0],123);protectedCollection(values);
 assert.throws(()=>fm.setModValue(0,256),api.M8ValidationError);assert.equal(values[0],123);
 const cloned=fm.clone();cloned.setModValue(0,0);assert.equal(values[0],123);assert.notEqual(cloned.modValues,values);
});

test('iteration sees current slots; explicit snapshots do not follow replacement',()=>{
 const g=new api.Groove({ppq:24,steps:Array(16).fill(6)}),steps=g.steps;
 const spread=[...steps],mapped=steps.map(x=>x),iterator=steps.values();
 assert.equal(iterator.next().value,6);g.setStep(1,12);assert.equal(iterator.next().value,12);
 assert.equal(spread[1],6);assert.equal(mapped[1],6);
 const visited=steps.map((value,index)=>{if(index===0)g.setStep(2,18);return value;});
 assert.equal(visited[2],18);
});
