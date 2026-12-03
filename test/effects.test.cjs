const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
const numeric=e=>[e.modFx.depth,e.modFx.frequency,e.modFx.width,e.modFx.reverbSend,e.delay.timeLeft,e.delay.timeRight,e.delay.feedback,e.delay.width,e.delay.reverbSend,e.reverb.roomSize,e.reverb.decay,e.reverb.shimmer,e.reverb.depth,e.reverb.frequency,e.reverb.width];
test('EFFECTS matches all captured numeric values and paired displays',()=>{
 const f=read('EFFECTS'),bytes=Buffer.from(f.bytes),e=songView(f).effects;
 assert.deepEqual(numeric(e),[255,254,253,252,251,250,249,248,247,246,245,244,243,242,241]);
 assert.deepEqual(e.modFx.type,{known:true,id:'flanger',label:'FLANGER',value:2});assert.ok(Object.isFrozen(e.modFx.type));
 assert.deepEqual(e.modFx.display,{type:'02 FLANGER',depthFrequency:'FF:FE',width:'FD',reverbSend:'FC'});
 assert.deepEqual(e.delay.display,{time:'FB:FA',feedback:'F9',width:'F8',reverbSend:'F7'});
 assert.deepEqual(e.reverb.display,{roomSize:'F6',decayShimmer:'F5:F4',depthFrequency:'F3:F2',width:'F1'});
 assert.equal(e.raw,f.data.effectsAndScope);assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const [name,range,type] of [['DEFAULT','6.5.x','00 CHORUS'],['DEFAULT','6.6.x','00 CHORUS'],['MODFX_COMB','6.6.x','03 COMB']])test(`${range} ${name} baseline Effects formatting`,()=>{
 const e=songView(read(name,range)).effects;
 assert.deepEqual(numeric(e),[64,128,255,0,48,48,128,255,0,255,192,0,16,255,255]);
 assert.deepEqual(e.modFx.display,{type,depthFrequency:'40:80',width:'FF',reverbSend:'00'});
 assert.deepEqual(e.delay.display,{time:'30:30',feedback:'80',width:'FF',reverbSend:'00'});
 assert.deepEqual(e.reverb.display,{roomSize:'FF',decayShimmer:'C0:00',depthFrequency:'10:FF',width:'FF'});
});
test('Effects type catalogs follow saved format and snapshots preserve raw regions',()=>{
 const old=read('DEFAULT'),modern=read('MODFX_COMB','6.6.x');
 old.data.effectsAndScope.modFxType=3;
 assert.equal(songView(old).effects.modFx.type.known,false);assert.equal(songView(old).effects.modFx.display.type,'03');
 assert.equal(songView(modern).effects.modFx.type.id,'comb');
 const bytes=Buffer.from(modern.bytes),before=songView(modern).effects,unknown=Buffer.from(before.raw.unknown0);
 modern.data.effectsAndScope.modFxType=255;modern.data.effectsAndScope.reverb.shimmer=7;
 const after=songView(modern).effects;
 assert.equal(after.modFx.type.known,false);assert.equal(after.modFx.type.value,255);assert.equal(after.modFx.display.type,'FF');
 assert.equal(before.modFx.type.id,'comb');assert.equal(before.reverb.display.decayShimmer,'C0:00');assert.equal(after.reverb.display.decayShimmer,'C0:07');
 assert.deepEqual(Buffer.from(after.raw.unknown0),unknown);assert.deepEqual(Buffer.from(modern.bytes),bytes);
});
