'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
const compact=r=>[r.transpose,r.volume,...fxs(r).flatMap(f=>[f.command.value,f.value])];
test('TABLES exposes exact boundary records including table FF',()=>{
 const f=read('TABLES'),bytes=Buffer.from(f.bytes),v=songView(f);
 assert.equal(v.tables.length,256);
 assert.deepEqual(compact(v.tables[0].rows[0]),[255,127,0,254,69,253,1,252]);
 assert.deepEqual(compact(v.tables[0].rows[15]),[251,126,27,250,42,249,43,248]);
 assert.deepEqual(compact(v.tables[255].rows[0]),[255,127,77,254,26,253,5,252]);
 assert.deepEqual(compact(v.tables[255].rows[15]),[251,126,76,250,75,249,74,248]);
 assert.equal(fxs(v.tables[0].rows[0])[0].command.label,'ARP');
 v.tables.forEach((t,i)=>assert.equal(t.raw,f.data.tables[i]));assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} all tables survive independently of None instruments`,()=>{
 const f=read('DEFAULT',range),v=songView(f);assert.equal(v.tables.length,256);
 assert.equal(v.instruments[0].type,'none');assert.equal('table' in v.instruments[0],false);
 for(const t of v.tables){assert.equal(t.rows.length,16);for(const r of t.rows){assert.equal(fxs(r).length,3);assert.equal(r.volume,null);}}
});
test('neutral tables never assume owner or modulator context; contextual view remains available',()=>{
 const f=read('DEFAULT');
 // Synthetic owner plus an instrument-dependent PLY command and modulation code.
 const instrument=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/instruments/SAM_TABLE.m8i')));
 f.data.instruments[0]=instrument.data.instrument;f.data.tables[0]=instrument.data.table;
 fxs(f.data.tables[255].rows[0])[0].command=0x92;fxs(f.data.tables[255].rows[0])[0].value=255;
 const v=songView(f);
 assert.equal(fxs(v.tables[0].rows[1])[0].command.known,false);assert.equal(fxs(v.tables[0].rows[1])[0].command.value,0x83);
 assert.equal(typeof fxs(v.tables[0].rows[1])[0].value,'number');
 assert.equal(fxs(v.instruments[0].table.rows[1])[0].command.label,'PLY');
 assert.equal(fxs(v.tables[255].rows[0])[0].command.known,false);assert.equal(fxs(v.tables[255].rows[0])[0].value,255);
 assert.equal(fxs(v.tables[1].rows[0])[0].command.label,'---');
 fxs(f.data.tables[255].rows[0])[0].value=1;
 assert.equal(fxs(v.tables[255].rows[0])[0].value,255);assert.equal(fxs(songView(f).tables[255].rows[0])[0].value,1);
});
