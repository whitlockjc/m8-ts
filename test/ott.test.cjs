const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
for(const name of ['LIMIT_SCOPE','MIX_SCOPE'])test(`${name} OTT controls match fixture and preserve amount API`,()=>{
 const f=read(name),bytes=Buffer.from(f.bytes),m=songView(f).mixer;
 assert.equal(m.ott,248);assert.equal(typeof m.ott,'number');assert.equal(m.display.ott,'F8');
 assert.equal(m.ottDetails.time,247);assert.equal(m.ottDetails.color,246);
 assert.deepEqual(m.ottDetails.display,{time:'F7',color:'F6'});
 assert.equal(m.ottDetails.raw,f.data.effectsAndScope.mixLimiterScope);assert.equal(m.raw,f.data.mixer);
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} default OTT details are 80/80`,()=>{
 const m=songView(read('DEFAULT',range)).mixer;
 assert.equal(m.ott,0);assert.equal(m.display.ott,'00');
 assert.equal(m.ottDetails.time,128);assert.equal(m.ottDetails.color,128);
 assert.deepEqual(m.ottDetails.display,{time:'80',color:'80'});
});
test('OTT details use Scope source independently of amount and retain snapshot values',()=>{
 const f=read('DEFAULT','6.6.x'),bytes=Buffer.from(f.bytes),scope=f.data.effectsAndScope.mixLimiterScope;
 scope.ottTime=0;scope.ottColor=255;f.data.mixer.ott=7;
 const before=songView(f).mixer;
 assert.equal(before.ott,7);assert.deepEqual(before.ottDetails.display,{time:'00',color:'FF'});
 assert.equal(before.ottDetails.color,255);
 scope.ottTime=15;scope.ottColor=16;f.data.mixer.ott=8;
 const after=songView(f).mixer;
 assert.equal(before.ott,7);assert.equal(before.ottDetails.time,0);assert.equal(before.ottDetails.color,255);
 assert.equal(after.ott,8);assert.deepEqual(after.ottDetails.display,{time:'0F',color:'10'});
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
