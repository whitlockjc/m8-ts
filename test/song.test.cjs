const {songView}=require('../dist/src/song');
const {hypersynthView}=require('../dist/src/hypersynth');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const bytesFor=(range,kind,name)=>fs.readFileSync(path.join(root,`fixtures/${range}/${kind}/${name}`));
for(const range of ['6.5.x','6.6.x'])test(`Song instrument collection ${range}`,()=>{
 for(const name of fs.readdirSync(path.join(root,`fixtures/${range}/songs`)).filter(n=>n.endsWith('.m8s'))){
 const bytes=bytesFor(range,'songs',name),file=parseM8(bytes),v=songView(file);
 assert.equal(v.instruments.length,128);assert.equal(v.raw,file.data);assert.equal(v.schemaVersion,file.schemaVersion);
 for(const [i,ins] of v.instruments.entries()){
 assert.equal(ins.raw,file.data.instruments[i]);assert.equal(ins.schemaVersion,range==='6.5.x'?'6.0.1':'6.0.2');
 if(ins.type==='none'){assert.equal('table' in ins,false);assert.equal('modulators' in ins,false);}else{
 assert.equal(ins.table.rows.length,16);assert.equal(ins.modulators.length,4);
 for(const [j,row] of ins.table.rows.entries()){
 assert.equal(row.transpose,file.data.tables[i].rows[j].transpose);
 assert.equal(row.volume,file.data.tables[i].rows[j].volume===255?null:file.data.tables[i].rows[j].volume);
 }
 }
 }
 assert.deepEqual(Buffer.from(file.bytes),bytes);
 }
});
for(const name of ['HYP_EMB_A','HYP_EMB_B'])test(`${name} slot 7F agrees with standalone interpreted fields`,()=>{
 const file=parseM8(bytesFor('6.6.x','songs',name+'.m8s'));
 const embedded=songView(file).instruments[127],portable=hypersynthView(parseM8(bytesFor('6.6.x','instruments',name+'.m8i')));
 assert.equal(embedded.type,'hypersynth');assert.equal(embedded.name,name);
 for(const field of ['parameters','filter','amplifier','mixer','modulators','transpose','tableTick','eqIndex'])assert.deepEqual(embedded[field],portable[field]);
 // Perturb only the owning Song table to prove the adapter selects slot 7F.
 file.data.tables[127].rows[0].transpose=0x12;file.data.tables[0].rows[0].transpose=0x34;
 assert.equal(songView(file).instruments[127].table.rows[0].transpose,0x12);
 assert.notEqual(embedded.table.rows[0].transpose,0x12);
});
test('songView rejects standalone files',()=>{
 assert.throws(()=>songView(parseM8(bytesFor('6.6.x','instruments','HYP_EMB_A.m8i'))),/requires a parsed Song/);
});
