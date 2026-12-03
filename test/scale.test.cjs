const {songView}=require('../dist/src/song');
const {scaleView}=require('../dist/src/scale');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,kind='scales',range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/${kind}/${name}.${kind==='songs'?'m8s':'m8n'}`)));
test('SCALES first and last slots match captured masks, names and tuning',()=>{
 const f=read('SCALES','songs'),v=songView(f);assert.equal(v.scales.length,16);
 assert.equal(v.project.scale.name,'CHROMATIC_MOD');assert.equal(v.project.scale.key.label,'E');assert.equal(v.project.scale.index,0);
 const a=v.scales[0],b=v.scales[15];
 assert.equal(a.name,'CHROMATIC_MOD');assert.equal(b.name,'IWATO_MOD');
 assert.equal(a.display.tuning,'459.99');assert.equal(b.display.tuning,'420.01');
 assert.equal(a.tuningOffsetHz,f.data.scales[0].tuningOffset);assert.equal(a.tuningHz,440+a.tuningOffsetHz);
 assert.ok(a.intervals.every(i=>i.enabled&&i.display.offset==='00.00'));
 assert.deepEqual(b.intervals.map((x,i)=>x.enabled?i:null).filter(x=>x!==null),[0,1,5,6,10]);
 assert.ok(b.intervals.filter(i=>!i.enabled).every(i=>i.offsetHundredths===0&&i.display.offset===null));
 v.scales.forEach((s,i)=>assert.equal(s.raw,f.data.scales[i]));
});
test('standalone MODIFIED retains hidden offsets and formats signed enabled offsets',()=>{
 const f=read('MODIFIED'),before=Buffer.from(f.bytes),s=scaleView(f);
 assert.equal(s.name,'MODIFIED');assert.equal(s.enabledNotes,0x555);assert.equal(s.display.tuning,'439.97');
 assert.deepEqual(s.intervals.map(i=>i.offsetHundredths),[2399,102,304,506,708,910,-2019,-1817,-1615,-1413,-1211,-2298]);
 assert.deepEqual(s.intervals.map(i=>i.display.offset),['23.99',null,'03.04',null,'07.08',null,'-20.19',null,'-16.15',null,'-12.11',null]);
 assert.deepEqual(s.intervals.map(i=>i.display.enabled),['ON','--','ON','--','ON','--','ON','--','ON','--','ON','--']);
 s.intervals.forEach(i=>assert.equal(i.offset,i.offsetHundredths/100));
 assert.equal(s.raw,f.data);assert.deepEqual(Buffer.from(f.bytes),before);
 const song=read('DEFAULT','songs');song.data.scales[10]=f.data;
 assert.deepEqual(songView(song).scales[10],s);
 assert.equal('key' in s,false);assert.equal('index' in s,false);
});
for(const range of ['6.5.x','6.6.x'])test(`${range} Song uses the shared Scale shape for all slots`,()=>{
 const f=read('DEFAULT','songs',range),s=songView(f).scales;
 assert.equal(s.length,16);s.forEach((v,i)=>{assert.equal(v.intervals.length,12);assert.equal(v.raw,f.data.scales[i]);});
 assert.equal(s[0].name,'CHROMATIC');assert.equal(s[0].display.tuning,'440.00');
});
test('names handle both padding conventions, full fields and unknown bytes without modifying raw data',()=>{
 const f=read('CHROMATIC_DEFAULT');assert.equal(scaleView(f).name,'CHROMATIC');
 f.data.name=Uint8Array.from([65,0,66,255,...Array(12).fill(90)]);
 assert.equal(scaleView(f).name,'A');assert.equal(f.data.name[2],66);
 f.data.name=new Uint8Array(16).fill(65);assert.equal(scaleView(f).name,'A'.repeat(16));
 f.data.name[0]=128;assert.equal(scaleView(f).name,null);
});
test('synthetic unknown mask bits, nonfinite tuning and snapshot values are preserved',()=>{
 const f=read('MODIFIED');f.data.enabledNotes=0xf555;f.data.tuningOffset=NaN;
 const s=scaleView(f);assert.equal(s.enabledNotes,0xf555);assert.equal(s.display.tuning,null);assert.ok(Number.isNaN(s.tuningOffsetHz));
 f.data.intervals[0].offset=-1;f.data.enabledNotes=0;
 assert.equal(s.intervals[0].display.offset,'23.99');assert.equal(s.intervals[0].enabled,true);
 assert.equal(scaleView(f).intervals[0].offsetHundredths,-1);assert.equal(scaleView(f).intervals[0].display.offset,null);
 assert.throws(()=>scaleView(read('DEFAULT','songs')),/requires a parsed Scale/);
});
