const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
for(const range of ['6.5.x','6.6.x'])test(`Project defaults ${range}`,()=>{
 const file=read('DEFAULT',range),p=songView(file).project;
 assert.equal(p.name,'DEFAULT');assert.equal(p.tempo,120);assert.equal(p.transpose,0);assert.equal(p.groove,0);
 assert.equal(p.scale.index,0);assert.equal(p.scale.name,'CHROMATIC');
 assert.deepEqual(p.scale.key,{known:true,id:'c',label:'C',value:0});
 assert.deepEqual(p.liveQuantize,{mode:'chain_length'});assert.equal(p.raw,file.data.projectSettings);
});
for(const [fixture,range] of [['PROJECT','6.5.x'],['PROJ_LOD','6.6.x']])test(`${fixture} matches captured Project fields without normalizing key F`,()=>{
 const file=read(fixture,range),bytes=Buffer.from(file.bytes),p=songView(file).project;
 assert.equal(p.name,fixture);assert.equal(p.tempo.toFixed(2),'121.99');assert.equal(p.tempo,121.98999786376953);
 assert.equal(p.transpose,255);assert.equal(p.groove,31);assert.equal(p.scale.index,14);assert.equal(p.scale.name,'IN-SEN');
 assert.deepEqual(p.scale.key,{known:false,id:undefined,label:undefined,value:15});
 assert.deepEqual(p.liveQuantize,{mode:'steps',steps:253});
 assert.equal(p.scale.raw,file.data.scales[14]);assert.equal(p.raw.scale,254);
 assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('Controlled key fixtures resolve E and G',()=>{
 assert.equal(songView(read('SCALES')).project.scale.key.label,'E');
 assert.equal(songView(read('KEY_ONLY')).project.scale.key.label,'G');
});
test('Project snapshot leaves raw bytes intact and preserves unknown key codes',()=>{
 const f=read('DEFAULT'),p=songView(f).project,bytes=Buffer.from(f.bytes);
 for(let key=12;key<16;key++){f.data.projectSettings.scale=key<<4;assert.equal(songView(f).project.scale.key.known,false);}
 f.data.projectSettings.liveQuantize=255;assert.deepEqual(songView(f).project.liveQuantize,{mode:'steps',steps:255});
 assert.equal(p.scale.key.value,0);assert.deepEqual(p.liveQuantize,{mode:'chain_length'});
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
