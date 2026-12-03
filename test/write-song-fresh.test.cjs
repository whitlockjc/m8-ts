const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songLayouts,songBaselines}=require('../dist/generated/song-encoding');
const {instrumentLayouts}=require('../dist/generated/instrument-encoding');
const {songFileEncodingOf}=require('../dist/src/song-encoding');
const file=(fw,name='DEFAULT')=>new Uint8Array(fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`));
function options(s){const {metadata,scale,key,...rest}=s;return {...rest,key:key.value};}
function plain(v){
 if(v===null||typeof v!=='object')return v;
 if('known'in v&&'value'in v)return v.value;
 if(v instanceof a.None)return {type:'none',name:v.name??''};
 if(v instanceof a.Groove)return {steps:[...v.steps],ppq:v.ppq};
 if(Array.isArray(v))return v.map(plain);
 return Object.fromEntries(Object.entries(v).filter(([k])=>!['metadata','schema','scale'].includes(k)&&!k.endsWith('Display')&&!k.endsWith('Visible')).map(([k,x])=>[k,plain(x)]));
}
function field(version,id){const l=songLayouts[version],f=l.fields.find(f=>f.id===id);return {...f,offset:l.headerSize+f.offset};}
for(const fw of ['6.5.x','6.6.x'])test(`${fw} fresh root reconstructs DEFAULT except deliberately zero-padded directory`,()=>{
 const raw=file(fw),loaded=a.readSong(raw),version=loaded.schema.version,baseline=songBaselines[version];
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),baseline.sha256);
 const fresh=new a.Song(options(loaded),{schemaVersion:version});assert.equal(songFileEncodingOf(fresh),undefined);
 const expected=raw.slice(),dir=field(version,'directory');expected.fill(0,dir.offset,dir.offset+dir.size);expected.set(Buffer.from(loaded.directory),dir.offset);
 for(const s of [fresh,new a.Song(fresh),fresh.clone()]){assert.deepEqual(a.writeSong(s),expected);assert.equal(songFileEncodingOf(s),undefined);assert.equal(s.metadata.source,undefined);}
 const output=a.writeSong(fresh);output.fill(0);assert.deepEqual(a.writeSong(fresh),expected);
 const noDirectory=options(loaded);delete noDirectory.directory;
 const defaulted=new a.Song(noDirectory,{schemaVersion:version});assert.equal(a.readSong(a.writeSong(defaulted)).directory,'/Songs/');
 assert.equal(a.parseM8(expected).schemaVersion,version);
});
for(const fw of ['6.5.x','6.6.x'])test(`${fw} all-plain inputs construct independent banks with fixture-backed component defaults`,()=>{
 const raw=file(fw),loaded=a.readSong(raw),version=loaded.schema.version,input=plain(options(loaded));
 const fresh=new a.Song(input,{schemaVersion:version}),out=a.writeSong(fresh),expected=raw.slice();
 const directory=field(version,'directory');expected.fill(0,directory.offset,directory.offset+directory.size);expected.set(Buffer.from(fresh.directory),directory.offset);
 // Fresh None records use the existing standalone None authoring baseline,
 // not otherwise inaccessible general/opaque fields from a loaded Song slot.
 const bank=field(version,'instruments'),iv=fresh.instruments[0].schema.version,layout=instrumentLayouts[iv].none;
 const none=new Uint8Array(fs.readFileSync(`${root}/fixtures/${fw}/instruments/NONE_DEFAULT.m8i`)).slice(layout.headerSize,layout.headerSize+layout.recordSize);
 const name=layout.fields.find(f=>f.path.join('.')==='general_settings.name');
 fresh.instruments.forEach((inst,i)=>{const record=none.slice();record.fill(inst.name===''?255:0,name.offset,name.offset+name.size);record.set(Buffer.from(inst.name),name.offset);expected.set(record,bank.offset+i*bank.size);});
 const scales=field(version,'scales'),{scaleLayouts}=require('../dist/generated/scale-encoding'),sl=scaleLayouts['4.0.1'],sn=sl.fields.find(f=>f.path.join('.')==='name');
 const scaleDefault=new Uint8Array(fs.readFileSync(`${root}/fixtures/6.5.x/scales/CHROMATIC_DEFAULT.m8n`)),defaultScale=a.readScale(scaleDefault);
 fresh.scales.forEach((scale,i)=>{const at=scales.offset+i*scales.size+sn.offset;
   if(scale.name===defaultScale.name)expected.set(scaleDefault.slice(sl.headerSize+sn.offset,sl.headerSize+sn.offset+sn.size),at);
   else {expected.fill(0,at,at+sn.size);expected.set(Buffer.from(scale.name),at);}
 });
 assert.deepEqual([...out.keys()].filter(i=>out[i]!==expected[i]).map(i=>[i,out[i],expected[i]]),[]);
 assert.deepEqual(a.writeSong(a.readSong(out)),out);
 fresh.tempo=123.25;fresh.name='AUTHORED';fresh.directory='/Songs/New/';fresh.rows[255].tracks[8].chain=254;
 const edited=a.readSong(a.writeSong(fresh));assert.equal(edited.tempo,123.25);assert.equal(edited.name,'AUTHORED');assert.equal(edited.rows[255].tracks[8].chain,254);
 assert.deepEqual(a.writeSong(fresh.clone()),a.writeSong(fresh));assert.equal(input.name,loaded.name);
});
test('fresh unused mappings are zero even when options came from a Song with cleared remnants',()=>{
 const loaded=a.readSong(file('6.6.x','MIDI_REPL_B')),v=loaded.schema.version,fresh=new a.Song(options(loaded),{schemaVersion:v});
 const out=a.writeSong(fresh),parsed=a.parseM8(out).data.midiMappings;
 for(const i of [0,1,2])for(const key of ['channel','controlNumber','destinationType','destinationIndex','destinationParameter','minimumValue','maximumValue'])assert.equal(parsed[i][key],0);
 assert.notDeepEqual(out,a.writeSong(loaded));assert.equal(a.readSong(out).midiMappings[3].destination.label,loaded.midiMappings[3].destination.label);
});
test('fresh null name rejects atomically, while a loaded uninterpreted name stays lossless',()=>{
 const raw=file('6.6.x'),loaded=a.readSong(raw),v=loaded.schema.version,input=options(loaded);input.name=null;
 assert.throws(()=>new a.Song(input,{schemaVersion:v}),e=>e instanceof a.M8ValidationError&&e.path.join('.')==='name');
 input.name='';const fresh=new a.Song(input,{schemaVersion:v});assert.equal(a.readSong(a.writeSong(fresh)).name,'');
 const l=songLayouts[v],project=l.fields.find(f=>f.id==='project_settings'),name=project.fields.find(f=>f.id==='name');raw[l.headerSize+project.offset+name.offset]=233;
 const uninterpreted=a.readSong(raw);assert.equal(uninterpreted.name,null);assert.deepEqual(a.writeSong(uninterpreted.clone()),raw);
});

test('public construction recreates the device-tested WRITE_NEW and preserves M8-saved WRITE_BACK',()=>{
 const baseline=a.readSong(file('6.6.x')),input=plain(options(baseline));delete input.directory;
 const fresh=new a.Song({...input,name:'WRITE_NEW',tempo:123.25},{schemaVersion:'6.6.2'});
 const wav=a.readInstrument(fs.readFileSync(`${root}/fixtures/6.6.x/instruments/WAV_DEFAULT.m8i`));
 wav.name='WRITE WAV';fresh.setInstrument(0,wav);
 fresh.rows[0].tracks[1].chain=0;fresh.chains[0].rows[0].phrase=0;
 const notes=[[0,'C-4'],[4,'E-4'],[8,'G-4'],[12,'C-5']];
 for(const [i,label] of notes){const row=fresh.phrases[0].rows[i];row.note=a.PhraseRow.resolveNote(label).value;row.instrument=0;row.volume=0x40;}
 const synthetic=new Uint8Array(fs.readFileSync(`${root}/fixtures/6.6.x/songs/WRITE_NEW_SYNTHETIC.bin`));
 // The original device fixture predates constructor defaults and used zero names.
 const expected=synthetic.slice(),bank=field('6.6.2','instruments'),layout=instrumentLayouts['6.0.2'].none,name=layout.fields.find(f=>f.path.join('.')==='general_settings.name');
 for(let i=1;i<128;i++)expected.fill(255,bank.offset+i*bank.size+name.offset,bank.offset+i*bank.size+name.offset+name.size);
 assert.deepEqual(a.writeSong(fresh),expected);assert.equal(fresh.metadata.source,undefined);
 const raw=file('6.6.x','WRITE_BACK'),saved=a.readSong(raw);
 assert.equal(saved.name,'WRITE_BACK');assert.equal(saved.directory,'/Songs/6_6_X/');assert.equal(saved.tempo,123.25);
 assert.equal(saved.instruments[0].name,'WRITE WAV');assert.equal(saved.instruments[0].type,'wavsynth');
 assert.equal(saved.rows[0].tracks[1].chain,0);assert.equal(saved.chains[0].rows[0].phrase,0);
 for(const [i,label] of notes){assert.equal(saved.phrases[0].rows[i].note.label,label);assert.equal(saved.phrases[0].rows[i].instrument,0);assert.equal(saved.phrases[0].rows[i].volume,0x40);}
 for(let i=1;i<128;i++){assert.equal(fresh.instruments[i].name,'');assert.equal(saved.instruments[i].name,null);assert.equal(saved.instruments[i].type,'none');}
 for(const s of [saved,saved.clone(),new a.Song(saved)])assert.deepEqual(a.writeSong(s),raw);
});
