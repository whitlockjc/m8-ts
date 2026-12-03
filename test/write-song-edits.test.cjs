const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const a=require('../dist/src'),{root}=require('../scripts/source.cjs');
const {songLayouts}=require('../dist/generated/song-encoding');
const {grooveSelectorOf}=require('../dist/src/models');
const readBytes=(fw,name='DEFAULT')=>new Uint8Array(fs.readFileSync(`${root}/fixtures/${fw}/songs/${name}.m8s`));
const load=(fw,name)=>a.readSong(readBytes(fw,name));
function field(version,path){let fields=songLayouts[version].fields,offset=songLayouts[version].headerSize,last;
 for(let i=0;i<path.length;i++){last=fields.find(f=>f.id===path[i]);assert.ok(last,path.join('.'));offset+=last.offset;if(last.repeated&&typeof path[i+1]==='number')offset+=last.size*path[++i];fields=last.fields;}
 return {offset,size:last.size*(last.repeated&&typeof path.at(-1)!=='number'?last.count:1),type:last.type};}
function slice(bytes,version,path){const f=field(version,path);return bytes.slice(f.offset,f.offset+f.size);}
function onlyChanges(before,after,ranges){assert.equal(after.length,before.length);for(let i=0;i<before.length;i++)if(before[i]!==after[i])assert.ok(ranges.some(r=>i>=r.offset&&i<r.offset+r.size),`unexpected change at ${i.toString(16)}`);}
for(const fw of ['6.5.x','6.6.x'])test(`${fw} edited settings and every bank encode at schema positions`,()=>{
 const s=load(fw),version=s.schema.version;let previous=a.writeSong(s);const allowed=[];
 function edit(path,fn,expected){fn();const output=a.writeSong(s),location=field(version,path);onlyChanges(previous,output,[location]);
  if(expected!==undefined){const v=new DataView(output.buffer,output.byteOffset+location.offset,location.size);assert.equal(location.type==='f4'?v.getFloat32(0,true):location.type==='s2'?v.getInt16(0,true):location.type==='u2'?v.getUint16(0,true):v.getUint8(0),expected);}
  previous=output;allowed.push(location);
 }
 edit(['project_settings','tempo'],()=>s.tempo=123.25,123.25);
 edit(['project_settings','transpose'],()=>s.transpose=44,44);
 edit(['project_settings','live_quantize'],()=>s.liveQuantize={mode:'steps',steps:7},7);
 edit(['project_settings','scale'],()=>{s.key=4;s.scaleIndex=15},0x4f);
 edit(['project_settings','groove'],()=>s.groove=31,31);
 edit(['project_settings','name'],()=>s.name='NEW SONG');
 edit(['directory'],()=>s.directory='/Songs/Edited/');
 const mi=['project_settings','midi_settings'];
 edit([...mi,'sync_settings','sync_in_clock'],()=>s.midiSettings.syncIn.enableClock(),1);
 edit([...mi,'sync_settings','sync_out_transport'],()=>s.midiSettings.syncOut.transport=2,2);
 edit([...mi,'record_note_channel'],()=>s.midiSettings.recording.noteChannel=16,16);
 edit([...mi,'control_map_channel'],()=>s.midiSettings.controlMapChannel=17,17);
 edit([...mi,'song_row_cue_channel'],()=>s.midiSettings.songRowCueChannel=16,16);
 edit([...mi,'track_midi_input_channels',7],()=>s.midiSettings.input.tracks[8].channel=16,16);
 edit([...mi,'track_midi_input_instruments',7],()=>s.midiSettings.input.tracks[8].instrument=127,127);
 edit(['mixer','mix'],()=>s.mixer.mix=254,254);
 edit(['mixer','track_volumes',7],()=>s.mixer.tracks[8].volume=123,123);
 edit(['mixer','analog_dual_mono_input_volume'],()=>s.mixer.inputs.analog.dualMonoVolume=null,255);
 edit(['mixer','analog_dual_mono_input_sends','delay'],()=>s.mixer.inputs.analog.dualMonoSends.delay=219,219);
 edit(['mixer','usb_input_volume'],()=>s.mixer.inputs.usb.volume=231,231);
 edit(['mixer','limiter_attack'],()=>s.mixer.limiter.attack=253,253);
 edit(['mixer','dj_filter_type'],()=>s.mixer.djFilter.type=2,2);
 edit(['mixer','soft_clip'],()=>s.mixer.enableSoftClip(),1);
 edit(['mixer','ott'],()=>s.mixer.ott.amount=220,220);
 edit(['effects_and_scope','mix_limiter_scope','ott_time'],()=>s.mixer.ott.time=221,221);
 edit(['effects_and_scope','mix_limiter_scope','ott_color'],()=>s.mixer.ott.color=222,222);
 edit(['effects_and_scope','mod_fx_type'],()=>s.effects.modFx.type=fw==='6.6.x'?3:2,fw==='6.6.x'?3:2);
 edit(['effects_and_scope','mod_fx','frequency'],()=>s.effects.modFx.frequency=201,201);
 edit(['effects_and_scope','delay','feedback'],()=>s.effects.delay.feedback=202,202);
 edit(['effects_and_scope','reverb','shimmer'],()=>s.effects.reverb.shimmer=203,203);
 edit(['eqs','mix','low_band','gain'],()=>s.mixer.eq.lowBand.gain=-0.25,-25);
 edit(['eqs','instrument',127,'high_band','type_and_mode'],()=>{s.eqs[127].highBand.type=2;s.eqs[127].highBand.mode=1},34);
 edit(['eqs','delay','mid_band','frequency'],()=>s.effects.delay.eq.midBand.frequency=1234,1234);
 edit(['eqs','reverb','high_band','q'],()=>s.effects.reverb.eq.highBand.q=99,99);
 edit(['rows',255,'tracks',7],()=>s.rows[255].tracks[8].chain=254,254);
 edit(['bookmarks',255,'track_mask'],()=>s.rows[255].tracks[8].enableBookmark(),128);
 if(fw==='6.6.x')edit(['row_bookmark_colors',255,'color'],()=>s.rows[255].bookmarkColor=0x1c,0x1c);
 edit(['chains',254,'rows',15,'phrase'],()=>s.chains[254].rows[15].phrase=254,254);
 edit(['chains',254,'rows',15,'transpose'],()=>s.chains[254].rows[15].transpose=255,255);
 edit(['phrases',254,'steps',15,'note'],()=>s.phrases[254].rows[15].note=128,128);
 edit(['phrases',254,'steps',15,'volume'],()=>s.phrases[254].rows[15].volume=127,127);
 edit(['phrases',254,'steps',15,'instrument'],()=>s.phrases[254].rows[15].instrument=127,127);
 edit(['phrases',254,'steps',15,'fx',2,'command'],()=>s.phrases[254].rows[15].fx3.command=0x90,0x90);
 edit(['phrases',254,'steps',15,'fx',2,'value'],()=>s.phrases[254].rows[15].fx3.value=249,249);
 edit(['tables',255,'rows',15,'transpose'],()=>s.tables[255].rows[15].transpose=255,255);
 edit(['tables',255,'rows',15,'fx',2,'value'],()=>s.tables[255].rows[15].fx3.value=248,248);
 edit(['grooves',31,'steps',15],()=>s.grooves[31].setStep(15,254),254);
 const ppqBefore=previous;s.grooves[31].setPPQ(48);previous=a.writeSong(s);onlyChanges(ppqBefore,previous,[field(version,['grooves',31]),field(version,['groove_ppqs',31])]);
 assert.equal(slice(previous,version,['groove_ppqs',31])[0],grooveSelectorOf(s.grooves[31]));
 edit(['scales',15],()=>s.scales[15].tune=441);
 assert.deepEqual(a.writeSong(s.clone()),previous);assert.deepEqual(a.writeSong(new a.Song(s)),previous);
 const again=a.readSong(previous);assert.equal(again.name,'NEW SONG');assert.equal(again.directory,'/Songs/Edited/');assert.equal(again.mixer.inputs.analog.dualMonoSends.delay,219);assert.equal(again.scales[15].tune,441);
 assert.deepEqual(a.writeSong(again),previous);
});

test('captured replacement mapping bytes match both M8 outcomes',()=>{
 for(const name of ['MIDI_REPL_B','MIDI_REPL_C']){
  const s=load('6.6.x','MIDI_REPL_A'),expected=readBytes('6.6.x',name),donor=a.readSong(expected),version=s.schema.version;
  s.setInstrument(0,donor.instruments[0]);const out=a.writeSong(s);
  for(const path of [['midi_mappings'],['instruments',0],['tables',0]])assert.deepEqual(slice(out,version,path),slice(expected,version,path));
  onlyChanges(readBytes('6.6.x','MIDI_REPL_A'),out,[field(version,['midi_mappings']),field(version,['instruments',0]),field(version,['tables',0])]);
 }
});

test('directory text preserves original tails when restored and zero pads deliberate changes',()=>{
 const source=readBytes('6.6.x','DIR_ROOT'),s=a.readSong(source),v=s.schema.version;
 s.directory='/Songs/';let out=a.writeSong(s);assert.deepEqual([...slice(out,v,['directory'])],[...Buffer.from('/Songs/'),...Array(121).fill(0)]);
 onlyChanges(source,out,[field(v,['directory'])]);s.directory='/';assert.deepEqual(a.writeSong(s),source);
 s.directory='';assert.ok(slice(a.writeSong(s),v,['directory']).every(x=>x===0));
});

for(const fw of ['6.5.x','6.6.x'])test(`${fw} stored outliers and opaque spans survive unrelated edits and clones`,()=>{
 const raw=readBytes(fw),v=a.parseM8(raw).schemaVersion;
 const at=p=>field(v,p).offset;
 raw[at(['groove_ppqs',0])]=255;raw[at(['mixer','soft_clip'])]=253;
 raw[at(['mixer','dj_filter_type'])]=254;raw[at(['effects_and_scope','mod_fx_type'])]=254;
 raw[at(['project_settings','midi_settings','record_velocity'])]=252;
 for(const name of ['channel','control_number','destination_type','destination_index','destination_parameter'])raw[at(['midi_mappings',0,name])]=254;
 for(const name of ['note','instrument','volume'])raw[at(['phrases',0,'steps',0,name])]=254;
 raw[at(['tables',0,'rows',0,'volume'])]=254;
 raw[at(['project_settings','scale'])]=255;
 raw[at(['midi_mappings',127,'channel'])]=0;raw[at(['midi_mappings',127,'destination_parameter'])]=231;
 const view=new DataView(raw.buffer);view.setFloat32(at(['project_settings','tempo']),1200.25,true);
 view.setInt16(at(['eqs','instrument',0,'low_band','gain']),-32768,true);
 for(const p of [['unknown_0'],['unknown_1'],['project_settings','unknown'],['effects_and_scope','unknown_0'],['effects_and_scope','unknown_1']]){const f=field(v,p);raw.fill(0xab,f.offset,f.offset+f.size);}
 const s=a.readSong(raw);assert.deepEqual(a.writeSong(s.clone()),raw);
 s.mixer.mix=123;const out=a.writeSong(new a.Song(s));onlyChanges(raw,out,[field(v,['mixer','mix'])]);
 assert.equal(a.parseM8(out).data.groovePpqs[0],255);assert.equal(a.parseM8(out).data.midiMappings[127].destinationParameter,231);
});

// Recreate captured banks via public replacements on a different loaded Song.
// These checks cannot pass by returning the original DEFAULT bytes.
for(const [fixture,paths,apply] of [
 ['MIXER',[['mixer']],(s,d)=>{s.mixer=new a.Mixer(d.mixer)}],
 ['LIMIT_SCOPE',[['mixer'],['effects_and_scope','mix_limiter_scope']],(s,d)=>{s.mixer=new a.Mixer(d.mixer)}],
 ['EFFECTS',[['effects_and_scope','mod_fx'],['effects_and_scope','delay'],['effects_and_scope','reverb'],['effects_and_scope','mod_fx_type']],(s,d)=>{s.effects=new a.Effects(d.effects)}],
 ['EQS',[['eqs','instrument']],(s,d)=>d.eqs.forEach((e,i)=>s.setEQ(i,new a.EQ(e)))],
 ['SCALES',[['scales']],(s,d)=>d.scales.forEach((e,i)=>s.setScale(i,new a.Scale(e)))],
 ['GROOVES',[['grooves'],['groove_ppqs']],(s,d)=>d.grooves.forEach((e,i)=>s.setGroove(i,new a.Groove(e)))],
 ['PHRASES',[['phrases']],(s,d)=>d.phrases.forEach((e,i)=>s.setPhrase(i,new a.Phrase(e)))],
 ['CHAINS',[['chains']],(s,d)=>d.chains.forEach((e,i)=>s.setChain(i,new a.Chain(e)))],
 ['TABLES',[['tables']],(s,d)=>d.tables.forEach((e,i)=>s.setTable(i,new a.Table(e)))],
 ['BOOKMARKS',[['rows'],['bookmarks']],(s,d)=>d.rows.forEach((e,i)=>s.setRow(i,e))],
 ['MIDI_SETTING',[['project_settings','midi_settings']],(s,d)=>{s.midiSettings=new a.MIDISettings(d.midiSettings)}],
 ['MIDI_MAPPING',[['midi_mappings']],(s,d)=>{d.instruments.forEach((e,i)=>s.setInstrument(i,e));d.midiMappings.forEach((e,i)=>e&&s.setMIDIMapping(i,e));}],
])test(`public replacements recreate ${fixture} stored regions`,()=>{
 const fw='6.5.x',s=load(fw),target=readBytes(fw,fixture),donor=a.readSong(target);apply(s,donor);
 const output=a.writeSong(s);for(const path of paths)assert.deepEqual(slice(output,s.schema.version,path),slice(target,s.schema.version,path),path.join('.'));
});
for(const fw of ['6.5.x','6.6.x'])test(`${fw} standalone instrument replacements preserve records and share Song Tables`,()=>{
 const song=load(fw),names=['NONE','WAV','MAC','SAM','FM','HYP','EXT','MID'];
 const expected=[];
 names.forEach((name,index)=>{const raw=fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}_DEFAULT.m8i`),instrument=a.readInstrument(raw);song.setInstrument(index,instrument);expected.push({raw,instrument});});
 const out=a.writeSong(song),v=song.schema.version;
 const {instrumentLayouts}=require('../dist/generated/instrument-encoding');
 expected.forEach(({raw,instrument},index)=>{const l=instrumentLayouts[instrument.schema.version][instrument.type];
  assert.deepEqual(slice(out,v,['instruments',index]),new Uint8Array(raw.slice(l.headerSize,l.headerSize+l.recordSize)));
  if(index!==0)assert.deepEqual(slice(out,v,['tables',index]),new Uint8Array(raw.slice(l.headerSize+l.recordSize)));
 });
 song.instruments[1].table.rows[0].fx1.value=177;assert.equal(song.tables[1].rows[0].fx1.value,177);
 const edited=a.writeSong(song);onlyChanges(out,edited,[field(v,['tables',1,'rows',0,'fx',0,'value'])]);
 assert.deepEqual(a.writeSong(song.clone()),edited);
});
test('cleared mappings cannot be resurrected and inactive residual bytes stay untouched',()=>{
 const s=load('6.6.x','MIDI_WAV_A'),before=a.writeSong(s),v=s.schema.version;s.clearMIDIMapping(0);
 const out=a.writeSong(s),original=slice(before,v,['midi_mappings',0]);assert.deepEqual(slice(out,v,['midi_mappings',0]),Uint8Array.from([0,0,0,0,...original.slice(4)]));
 assert.equal(a.readSong(out).midiMappings[0],null);onlyChanges(before,out,[field(v,['midi_mappings',0])]);
});

test('unchanged non-ASCII loaded text and tails survive an unrelated edit',()=>{
 const raw=readBytes('6.6.x'),v='6.6.2';raw[field(v,['directory']).offset+1]=0xe9;raw[field(v,['project_settings','name']).offset]=0xe9;
 const song=a.readSong(raw);assert.equal(song.name,null);assert.deepEqual(a.writeSong(song.clone()),raw);
 song.mixer.mix=17;onlyChanges(raw,a.writeSong(song),[field(v,['mixer','mix'])]);
});
