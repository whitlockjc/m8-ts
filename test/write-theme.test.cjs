'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Theme,Color,Scale,readTheme,writeTheme,M8ValidationError}=require('../dist/src');
const roles=['background','textEmpty','textInfo','textDefault','textValue','textTitles','playMarkers','cursor','selection','scopeSlider','meterLow','meterMid','meterPeak'];
// Independent literal RGB transcriptions of the manifests/captures. Expected
// bytes are not parsed to supply constructor or setter inputs at test runtime.
const defaults=['000000','202830','485060','90B0B8','FFFFFF','FF2040','00FF60','00FFFF','00FF80','90B8B8','00FFE0','FFFF50','FF0080'];
const fixtures=[
 ['6.5.x/DEFAULT',defaults],
 ['6.5.x/MODIFIED',['010203','212931','495161','91B1B9','FEFDFC','FB2241','04FA62','05F9F8','06F781','92BABB','07F6E1','F5F452','F30882']],
 ['6.6.x/DEFAULT',defaults],
 ['6.6.x/THEME_HSV_A',['000000','202830','485060','90B0B8','FFFFFF','FF2040','00FF60','00FFFF','00FF80','90B8B8','00FFE0','FFFF50','C0A85F']],
 ['6.6.x/THEME_HSV_B',['000000','FF0000','FF000F','FFFC00','FFFF00','03FF00','00FF00','00FFFF','00FFFF','0003FF','0000FF','FC00FF','FF00FF']],
 ['6.6.x/THEME_HSV_C',['000000','FF0000','FF000F','FFFC00','FFFF00','03FF00','00FF00','00FFFC','5FC0BF','0003FF','0000FF','FC00FF','FF00FF']],
];
const bytes=id=>{const [firmware,name]=id.split('/');return fs.readFileSync(`${root}/fixtures/${firmware}/themes/${name}.m8t`)};
const rgb=hex=>({r:parseInt(hex.slice(0,2),16),g:parseInt(hex.slice(2,4),16),b:parseInt(hex.slice(4,6),16)});
const options=colors=>Object.fromEntries(roles.map((role,i)=>[role,rgb(colors[i])]));
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
for(const [id,colors]of fixtures){
 test(`${id} lossless reading/copying/cloning and output isolation`,()=>{
  const source=bytes(id),theme=readTheme(source),original=Buffer.from(source);
  source.fill(0); // Neither parsed state nor its private encoding borrows input bytes.
  for(const copy of [theme,theme.clone(),new Theme(theme),new Theme(theme).clone()])equal(writeTheme(copy),original);
  assert.equal(new Theme(theme).metadata.source,undefined);
  const output=writeTheme(theme);output.fill(0);equal(writeTheme(theme),original);
  equal(theme.metadata.source.bytes,original);
  for(const role of roles)void theme[role].hsv;
  equal(writeTheme(theme),original); // Derived HSV reads must not quantize RGB.
 });
 test(`${id} fresh constructor and RGB setter authoring exactly match device bytes`,()=>{
  const expected=bytes(id),constructed=new Theme(options(colors));
  assert.equal(constructed.metadata.source,undefined);equal(writeTheme(constructed),expected);
  const edited=new Theme(options(defaults));
  for(const role of roles)for(const channel of ['r','g','b'])edited[role][channel]=options(colors)[role][channel];
  equal(writeTheme(edited),expected);
  const replaced=new Theme(options(defaults));for(const role of roles)replaced[role]=new Color(options(colors)[role]);
  equal(writeTheme(replaced),expected);
 });
}
test('recorded HSV A/B/C editing recipes reproduce complete files without converting unchanged colors',()=>{
 const a=new Theme(options(defaults));a.meterPeak.setHSV({h:0x20,s:0x80,v:0xc0});
 equal(writeTheme(a),bytes('6.6.x/THEME_HSV_A'));
 const b=new Theme(options(defaults)),hues=[0,0,255,42,43,85,86,128,129,171,172,214,215];
 for(let i=1;i<13;i++)if(i!==7)b[roles[i]].setHSV({h:hues[i],s:255,v:255});
 // B's cursor was untouched on device; its derived H=80 is not an edit recipe.
 equal(writeTheme(b),bytes('6.6.x/THEME_HSV_B'));
 const c=b.clone();c.cursor.setHSV({h:128,s:255,v:255});c.selection.setHSV({h:128,s:128,v:192});
 equal(writeTheme(c),bytes('6.6.x/THEME_HSV_C'));equal(writeTheme(b),bytes('6.6.x/THEME_HSV_B'));
});
test('RGB edits touch only their schema channel and retain original provenance',()=>{
 const source=bytes('6.5.x/DEFAULT'),theme=readTheme(source),expected=Buffer.from(source);
 theme.textInfo.g=0x99;expected[21]=0x99;
 equal(writeTheme(theme),expected);equal(theme.metadata.source.bytes,source);
 const copy=new Theme(theme);copy.textInfo.g=0x55;
 equal(writeTheme(theme),expected);assert.equal(copy.metadata.source,undefined);
});
test('every byte channel value is writable without HSV normalization',()=>{
 const theme=new Theme(options(defaults));
 for(let value=0;value<=255;value++){
  for(const role of roles)for(const channel of ['r','g','b'])theme[role][channel]=value;
  const output=writeTheme(theme);equal(output.subarray(14),Buffer.alloc(39,value));
  const loaded=readTheme(output);for(const role of roles)assert.deepEqual([loaded[role].r,loaded[role].g,loaded[role].b],[value,value,value]);
 }
});
test('writer rejects wrong or forged instances with structured validation errors',()=>{
 for(const input of [undefined,null,{},[],new Scale(),Object.create(Theme.prototype),new Proxy(new Theme(options(defaults)),{})]){
  assert.throws(()=>writeTheme(input),e=>{assert.ok(e instanceof M8ValidationError);assert.equal(e.context,'writeTheme');assert.deepEqual(e.path,['theme']);return true;});
 }
});
