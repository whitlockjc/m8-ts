'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Y=require('yaml');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const load=(fw,folder,name)=>fs.readFileSync(`${root}/fixtures/${fw}/${folder}/${name}`);
function comment(doc,path){const parent=doc.getIn(path.slice(0,-1),true);return parent.items.find(p=>p.key.value===path.at(-1)).key.commentBefore?.trim();}
const expected=r=>r.status==='resolved'?r.command.label:r.status==='requires_instrument'?'Instrument context required':r.status==='unrecognized'?'Unknown FX command':undefined;
function checkContainer(doc,container,path){container.rows.forEach((row,i)=>{for(const slot of ['fx1','fx2','fx3'])assert.equal(comment(doc,[...path,'rows',i,slot]),expected(container.resolveFX(i,slot)));});}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.endsWith('_TABLE.m8i')))test(`FX comments use actual Instrument and modulator catalogs ${fw}/${name}`,()=>{
 const source=load(fw,'instruments',name),inst=a.readInstrument(source);
 for(const compact of [false,true]){
  const text=a.writeInstrument(inst,{format:'yaml',comments:true,compact});
  if(inst.table)checkContainer(Y.parseDocument(text),inst.table,['data','table']);
  else assert.equal(Y.parse(text).data.table,undefined);
  assert.deepEqual(Y.parse(text),JSON.parse(a.writeInstrument(inst,{format:'json'})));
  assert.deepEqual(Buffer.from(a.writeInstrument(a.readInstrument(text,{format:'yaml'}))),source);
 }
});
for(const suffix of ['A','B','C'])test(`FX_CTX_${suffix} comments preserve unresolved bytes and never reuse transient labels`,()=>{
 const source=load('6.6.x','songs',`FX_CTX_${suffix}.m8s`),song=a.readSong(source);
 for(const compact of [false,true]){
  const text=a.writeSong(song,{format:'yaml',comments:true,compact}),doc=Y.parseDocument(text);
  checkContainer(doc,song.phrases[0],['data','phrases',0]);
  assert.equal(comment(doc,['data','phrases',0,'rows',0,'fx1']),suffix==='A'?'PLY':'Instrument context required');
  assert.equal(comment(doc,['data','phrases',0,'rows',0,'fx3']),undefined);
  assert.deepEqual(Buffer.from(a.writeSong(a.readSong(text,{format:'yaml'}))),source);
 }
});
test('Song FX comments use conservative local carry, invalidate control flow and distinguish unowned Tables',()=>{
 const song=new a.Song({}, {schemaVersion:'6.6.2'});song.setInstrument(0,new a.Sampler({}, {schemaVersion:'6.0.2'}));
 const p=song.phrases[0];p.rows[0].instrument=0;
 for(const i of [0,1,2,3,4])p.rows[i].fx1.command=0x83;
 p.rows[2].fx2.setCommand('INS');p.rows[4].instrument=0;
 for(const index of [0,128])song.tables[index].rows[0].fx1.command=0x83;
 song.tables[128].rows[0].fx2.command=0;song.tables[128].rows[0].fx3.command=0xfe;
 const text=a.writeSong(song,{format:'yaml',comments:true,compact:true,preserveBytes:false}),doc=Y.parseDocument(text);
 for(const i of [0,1,4])assert.equal(comment(doc,['data','phrases',0,'rows',i,'fx1']),'PLY');
 for(const i of [2,3])assert.equal(comment(doc,['data','phrases',0,'rows',i,'fx1']),'Instrument context required');
 assert.equal(comment(doc,['data','tables',0,'rows',0,'fx1']),'PLY');
 assert.equal(comment(doc,['data','tables',128,'rows',0,'fx1']),'Instrument context required');
 assert.equal(comment(doc,['data','tables',128,'rows',0,'fx2']),'ARP');
 assert.equal(comment(doc,['data','tables',128,'rows',0,'fx3']),'Unknown FX command');
 assert.deepEqual(Buffer.from(a.writeSong(a.readSong(text,{format:'yaml'}))),Buffer.from(a.writeSong(song)));
});
test('FX comments regenerate after modulator edits and ignore stale text without changing arguments',()=>{
 const inst=a.readInstrument(load('6.5.x','instruments','SAM_TABLE.m8i'));
 inst.table.rows[0].fx1.command=0x93;inst.table.rows[0].fx1.value=0xff;
 inst.setModulator(0,0,128,new a.AHDEnvelopeParameters());
 const first=a.writeInstrument(inst,{format:'yaml',compact:true,comments:true});assert.equal(comment(Y.parseDocument(first),['data','table','rows',0,'fx1']),'AT1');
 const copy=a.readInstrument(first.replace('# AT1','# stale label'),{format:'yaml'});
 assert.deepEqual(Buffer.from(a.writeInstrument(copy)),Buffer.from(a.writeInstrument(inst)));
 copy.setModulator(0,0,128,new a.LFOParameters());
 const second=a.writeInstrument(copy,{format:'yaml',compact:true,comments:true});
 assert.equal(comment(Y.parseDocument(second),['data','table','rows',0,'fx1']),expected(copy.table.resolveFX(0,'fx1')));
 assert.doesNotMatch(second,/# stale label/);assert.equal(copy.table.rows[0].fx1.value,0xff);
 assert.match(second,/fx1: \{ command: 0x93, value: 0xFF \}/);
});
