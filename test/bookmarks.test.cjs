const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=range=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/BOOKMARKS.m8s`)));
const odd=[true,false,true,false,true,false,true,false],even=odd.map(x=>!x);
for(const range of ['6.5.x','6.6.x'])test(`${range} bookmark masks include empty cells and boundary rows`,()=>{
 const f=read(range),before=Buffer.from(f.bytes),v=songView(f);
 assert.equal(v.rows.length,256);
 const masks=range==='6.5.x'?[170,85,85,170]:[85,170,85,170];
 [0,1,254,255].forEach((row,i)=>{assert.equal(v.rows[row].bookmarks.trackMask,masks[i]);assert.deepEqual(v.rows[row].bookmarks.tracks,masks[i]===85?odd:even);});
 for(let i=2;i<254;i++)assert.deepEqual(v.rows[i].bookmarks.tracks,Array(8).fill(false));
 assert.deepEqual(v.rows[254].tracks,Array(8).fill(null));assert.deepEqual(v.rows[254].bookmarks.tracks,odd);
 if(range==='6.5.x'){
  assert.deepEqual(v.rows[0].tracks,[1,2,3,4,5,6,7,8]);assert.deepEqual(v.rows[255].tracks,[8,7,6,5,4,3,2,1]);
  assert.ok(v.rows.every(r=>r.bookmarkColor===null));
 }else assert.ok(v.rows.every(r=>r.tracks.every(c=>c===null)));
 v.rows.forEach((r,i)=>{assert.equal(r.raw,f.data.rows[i]);assert.equal(r.bookmarks.raw,f.data.bookmarks[i]);});
 assert.deepEqual(Buffer.from(f.bytes),before);
});
test('all captured theme-role colors and arrow variants use canonical enum labels',()=>{
 const v=songView(read('6.6.x'));
 const codes=[5,6,7,8,9,10,11,12,4,3,2,1];
 const labels=['TEXT:TITLES','PLAY MARKERS','CURSOR','SELECTION','SCOPE/SLIDER','METER LOW','METER MID','METER PEAK','TEXT:VALUE','TEXT:DEFAULT','TEXT:INFO','TEXT:EMPTY'];
 codes.forEach((code,i)=>{
  const a=v.rows[i+1].bookmarkColor,b=v.rows[243+i].bookmarkColor;
  assert.equal(a.value,code);assert.equal(a.label,labels[i]);assert.equal(a.known,true);
  assert.equal(b.value,code+16);assert.equal(b.label,(code===6?'PLAY MARKER':labels[i])+' ><');assert.equal(b.known,true);
  assert.ok(Object.isFrozen(a));assert.ok(Object.isFrozen(b));
 });
 assert.deepEqual(v.rows[0].bookmarkColor,{known:true,value:0,id:'unselected',label:'unselected'});
 assert.equal(v.rows[255].bookmarkColor.id,'unselected');
});
test('synthetic unknown color survives and readable fields are snapshots',()=>{
 const f=read('6.6.x'),bytes=Buffer.from(f.bytes);f.data.rowBookmarkColors[0].color=0xff;
 const v=songView(f).rows[0];assert.deepEqual(v.bookmarkColor,{known:false,value:255,id:undefined,label:undefined});
 assert.equal(f.data.rowBookmarkColors[0].color,255);
 f.data.bookmarks[0].trackMask=0;f.data.rowBookmarkColors[0].color=0;
 assert.equal(v.bookmarks.trackMask,85);assert.deepEqual(v.bookmarks.tracks,odd);assert.equal(v.bookmarkColor.value,255);
 const next=songView(f).rows[0];assert.equal(next.bookmarks.trackMask,0);assert.equal(next.bookmarkColor.id,'unselected');
 assert.deepEqual(Buffer.from(f.bytes),bytes);
});
