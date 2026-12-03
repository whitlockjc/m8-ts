'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('../scripts/source.cjs');
const api=require('../dist/src');
for(const [range,version] of [['6.5.x','6.0.1'],['6.6.x','6.0.2']]) {
 test(`standalone instrument record provenance ${range}`,()=>{
  for(const prefix of ['NONE','WAV','MAC','SAM','FM','HYP','EXT','MID']) {
   const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/instruments/${prefix}_DEFAULT.m8i`));
   const expected=Buffer.from(bytes.subarray(14,229));
   const instrument=api.readInstrument(bytes);
   assert.deepEqual(Object.keys(instrument.metadata).sort(),['schemaVersion','source']);
   assert.equal(instrument.metadata.schemaVersion,version);
   assert.deepEqual(Buffer.from(instrument.metadata.source.bytes),expected);
   const clone=instrument.clone();
   bytes.fill(0);instrument.metadata.source.bytes.fill(0);
   if(prefix!=='NONE')clone.name='EDIT';
   assert.deepEqual(Buffer.from(clone.metadata.source.bytes),expected);
   assert.deepEqual(Buffer.from(instrument.metadata.source.bytes),expected);
   assert.deepEqual(new instrument.constructor(instrument).metadata,{});
  }
 });
 test(`all embedded records retain their bytes and instrument schema ${range}`,()=>{
  const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/songs/DEFAULT.m8s`));
  const song=api.readSong(bytes);
  for(let index=0;index<128;index++) {
   const expected=Buffer.from(bytes.subarray(80446+index*215,80446+(index+1)*215));
   const instrument=song.instruments[index];
   assert.equal(instrument.metadata.schemaVersion,version);
   assert.deepEqual(Buffer.from(instrument.metadata.source.bytes),expected);
   assert.deepEqual(Buffer.from(instrument.clone().metadata.source.bytes),expected);
  }
  const original=song.instruments[127].metadata.source.bytes;
  bytes.fill(0);song.instruments[127].metadata.source.bytes.fill(0);
  assert.deepEqual(song.instruments[127].metadata.source.bytes,original);
  const copy=fixtureConstruct(api.Song, song);
  assert.deepEqual(copy.instruments[127].metadata,song.instruments[127].metadata);
 });
}
test('uninterpreted NONE record bytes survive reading and cloning',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.6.x/instruments/NONE_DEFAULT.m8i'));
 for(let i=29;i<229;i++)bytes[i]=(i*37)&255;
 const expected=Buffer.from(bytes.subarray(14,229));
 const instrument=api.readInstrument(bytes);
 assert.deepEqual(Buffer.from(instrument.clone().metadata.source.bytes),expected);
});
