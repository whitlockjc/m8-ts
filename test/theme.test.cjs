const {themeView}=require('../dist/src/theme');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/themes/${name}.m8t`)));
const expected={background:'010203',textEmpty:'212931',textInfo:'495161',textDefault:'91B1B9',textValue:'FEFDFC',textTitles:'FB2241',playMarkers:'04FA62',cursor:'05F9F8',selection:'06F781',scopeSlider:'92BABB',meterLow:'07F6E1',meterMid:'F5F452',meterPeak:'F30882'};
test('MODIFIED all 39 components and hex displays match the captured Theme',()=>{
 const f=read('MODIFIED'),bytes=Buffer.from(f.bytes),v=themeView(f);
 assert.deepEqual(Object.keys(v.colors),Object.keys(expected));
 for(const [key,hex] of Object.entries(expected)){
  const c=v.colors[key],parts=hex.match(/../g);
  assert.deepEqual([c.r,c.g,c.b],parts.map(p=>parseInt(p,16)));
  assert.equal(c.hex,'#'+hex);assert.deepEqual(c.display,{r:parts[0],g:parts[1],b:parts[2]});assert.equal(c.raw,f.data[key]);
 }
 assert.equal(v.raw,f.data);assert.deepEqual(Buffer.from(f.bytes),bytes);
 assert.equal('name' in v,false);assert.equal('mode' in v,false);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} DEFAULT preserves every RGB byte including boundaries`,()=>{
 const f=read('DEFAULT',range),v=themeView(f);assert.equal(Object.keys(v.colors).length,13);
 for(const [key,c] of Object.entries(v.colors)){
  assert.deepEqual([c.r,c.g,c.b],[f.data[key].r,f.data[key].g,f.data[key].b]);
  assert.deepEqual(Buffer.from(c.hex.slice(1),'hex'),Buffer.from([c.r,c.g,c.b]));
 }
 assert.equal(v.colors.background.hex,'#000000');assert.equal(v.colors.textValue.hex,'#FFFFFF');
});
test('Theme fields and formatting are snapshots while raw remains accessible',()=>{
 const f=read('MODIFIED'),bytes=Buffer.from(f.bytes),before=themeView(f);
 f.data.background.r=255;const after=themeView(f);
 assert.equal(before.colors.background.r,1);assert.equal(before.colors.background.hex,'#010203');
 assert.equal(after.colors.background.r,255);assert.equal(after.colors.background.hex,'#FF0203');
 assert.equal(before.colors.background.raw.r,255);assert.deepEqual(Buffer.from(f.bytes),bytes);
 const scale=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/scales/MODIFIED.m8n')));
 assert.throws(()=>themeView(scale),/requires a parsed Theme/);
});
