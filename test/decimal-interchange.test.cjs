const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Y=require('yaml');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
const parse=(t,f)=>f==='json'?JSON.parse(t):Y.parse(t),stringify=(d,f)=>f==='json'?JSON.stringify(d):Y.stringify(d);
const load=(p)=>fs.readFileSync(root+'/fixtures/'+p);
for(const format of ['json','yaml'])test(`${format} rounded Scale tune preserves distinct M8 encodings, exact snapshot input and unrelated edits`,()=>{
 const scales=[a.readScale(load('6.5.x/scales/MODIFIED.m8n')),...['A','B'].map(x=>a.readSong(load(`6.6.x/songs/TUNE_${x}.m8s`)).scales[0])];
 for(const scale of scales){
  const original=a.writeScale(scale),doc=parse(a.writeScale(scale,{format, ...(format==='yaml'?{compact:true,comments:true}:{})}),format);
  assert.equal(doc.data.tune,439.97);
  const imported=a.readScale(stringify(doc,format),{format});equal(a.writeScale(imported),original);equal(a.writeScale(imported.clone()),original);
  doc.data.name='EDITED';const expected=scale.clone();expected.name='EDITED';equal(a.writeScale(a.readScale(stringify(doc,format),{format})),a.writeScale(expected));
  doc.data.tune=scale.tune;equal(a.writeScale(a.readScale(stringify(doc,format),{format})),a.writeScale(expected));
  doc.data.tune=439.971;assert.throws(()=>a.readScale(stringify(doc,format),{format}),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='data.tune');
  doc.data.tune=442.25;expected.tune=442.25;equal(a.writeScale(a.readScale(stringify(doc,format),{format})),a.writeScale(expected));
  const semantic=parse(a.writeScale(scale,{format,preserveBytes:false}),format);assert.equal(semantic.data.tune,439.97);assert.equal(semantic.preservation,undefined);
 }
 assert.notDeepEqual(Buffer.from(a.writeScale(scales[1])),Buffer.from(a.writeScale(scales[2])));
});
for(const format of ['json','yaml'])for(const fw of ['6.5.x','6.6.x'])test(`${fw} ${format} embedded decimals preserve raw Song bytes and real edits`,()=>{
 const source=Buffer.from(load(`${fw}/songs/DEFAULT.m8s`));source.writeFloatLE(123.456,0x8f);
 const song=a.readSong(source),text=a.writeSong(song,{format}),doc=parse(text,format);
 assert.equal(doc.data.tempo,123.46);equal(a.writeSong(a.readSong(text,{format})),source);
 doc.data.tempo=124.25;const expected=song.clone();expected.tempo=124.25;
 equal(a.writeSong(a.readSong(stringify(doc,format),{format})),a.writeSong(expected));
});
for(const format of ['json','yaml'])test(`${format} bounds are never rounded into validity and integer decimal controls stay numeric`,()=>{
 for(const offset of [-20.00001,20.00001]){
  const bytes=Buffer.from(a.writeScale(new a.Scale()));bytes.writeFloatLE(offset,56);const scale=a.readScale(bytes);
  const text=a.writeScale(scale,{format});assert.equal(parse(text,format).data.tune,scale.tune);equal(a.writeScale(a.readScale(text,{format})),bytes);
  assert.throws(()=>a.writeScale(scale,{format,preserveBytes:false}),a.M8ValidationError);
 }
 const song=new a.Song({}, {schemaVersion:'6.6.2'});song.eqs[0].lowBand.gain=0.75;song.scales[0].intervals[0].offset=-0.25;
 const doc=parse(a.writeSong(song,{format,preserveBytes:false}),format);
 assert.equal(doc.data.eqs[0].lowBand.gain,0.75);assert.equal(doc.data.scales[0].intervals[0].offset,-0.25);
 assert.equal(Number.isInteger(doc.data.eqs[0].lowBand.frequency),true);assert.equal(doc.data.grooves[0].ppq,24);
 equal(a.writeSong(a.readSong(stringify(doc,format),{format})),a.writeSong(song));
});
