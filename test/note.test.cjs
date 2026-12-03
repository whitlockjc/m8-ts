'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const {catalogs:c}=require('../dist/generated/catalogs');
for(const range of ['6.5.x','6.6.x'])test(`Phrase note domain and preservation ${range}`,()=>{
 const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/songs/DEFAULT.m8s`));const file=parseM8(bytes);
 // Build just one phrase to exercise every byte without repeatedly adapting the Song.
 const {createPhrase}=require('../dist/src/phrase');
 for(let value=0;value<256;value++){
 file.data.phrases[0].steps[0].note=value;
 const note=createPhrase(file.data.phrases[0],file.data.instruments,range==='6.5.x'?'6.0.1':'6.0.2').rows[0].note;
 const entry=c.sequencing_6_5_0_note[value];
 assert.deepEqual(note,value===255?null:entry?{known:true,value,id:entry.id,label:entry.label}:{known:false,value,id:undefined,label:undefined});
 assert.ok(Object.isFrozen(note));
 }
 assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('PHRASES endpoints, octave rollover and screenshot C-4',()=>{
 const file=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/PHRASES.m8s')));
 const rows=songView(file).phrases[0].rows;
 for(const [row,label] of [[0,'C-1'],[1,'C#1'],[11,'B-1'],[12,'C-2'],[13,'---'],[15,'G-B']])assert.equal(rows[row].note?.label ?? '---',label);
 assert.equal(c.sequencing_6_5_0_note[0x24].label,'C-4');
 assert.equal(c.sequencing_6_5_0_note[0x6c].label,'C-A');
});

test('NOTE_OFF captured on 6.6.3C resolves note-off separately from unset and FX',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.6.x/songs/NOTE_OFF.m8s'));
 const file=parseM8(bytes),phrase=songView(file).phrases[0];
 assert.deepEqual(phrase.rows[0].note,{known:true,id:'note_off',label:'OFF',value:0x80});
 assert.equal(phrase.rows[1].note,null);
 assert.equal(fxs(phrase.rows[0])[0].command.id,'unset');
 assert.equal(bytes[0xaee],0x80);assert.deepEqual(Buffer.from(file.bytes),bytes);
});
