'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const state=p=>p.rows.map(r=>({note:r.note?.value??null,instrument:r.instrument,volume:r.volume,fx:[r.fx1,r.fx2,r.fx3].map(f=>[f.command,f.value])}));
for(const range of ['6.5.x','6.6.x'])test(`${range}: default Phrase matches M8 and writes unchanged Song bytes`,()=>{
 const bytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`),song=api.readSong(bytes),phrase=new api.Phrase();
 assert.deepEqual(state(phrase),state(song.phrases[0]));song.setPhrase(0,phrase);assert.deepEqual(Buffer.from(api.writeSong(song)),bytes);
});
test('Phrase partial options preserve zero, null, independent rows and FX',()=>{
 const p=new api.Phrase(),other=new api.Phrase();assert.equal(p.rows.length,16);
 const row=new api.PhraseRow({note:0,instrument:0,volume:0,fx1:{value:23}});
 assert.equal(row.note.value,0);assert.equal(row.instrument,0);assert.equal(row.volume,0);assert.equal(row.fx1.command,null);assert.equal(row.fx1.value,23);
 const empty=new api.PhraseRow({note:undefined,instrument:undefined,volume:undefined});assert.equal(empty.note,null);assert.equal(empty.instrument,null);assert.equal(empty.volume,null);
 p.rows[0].fx1.value=77;assert.equal(p.rows[0].fx2.value,0);assert.equal(p.rows[1].fx1.value,0);assert.equal(other.rows[0].fx1.value,0);
 const copy=p.clone();copy.rows[0].fx1.value=1;assert.equal(p.rows[0].fx1.value,77);
 for(const key of ['note','instrument','volume'])assert.throws(()=>{row[key]=undefined},api.M8ValidationError);
});
test('supplied Phrase collections stay complete and invalid overrides reject',()=>{
 for(const rows of [null,[],Array(16),Array(16).fill(undefined),Array(15).fill({})])assert.throws(()=>new api.Phrase({rows}),api.M8ValidationError);
 assert.equal(new api.Phrase({rows:Array.from({length:16},()=>({}))}).rows[15].note,null);
 for(const options of [null,[],{note:129},{instrument:128},{volume:128},{fx1:null},{bad:1}])assert.throws(()=>new api.PhraseRow(options),api.M8ValidationError);
 assert.throws(()=>new api.Phrase().rows.pop(),TypeError);
});
