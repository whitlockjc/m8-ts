const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
function options(name='FM_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{algorithm:0,operators:Array.from({length:4},()=>({shape:0,ratio:1,ratioFine:0,level:128,feedback:0,modA:0,modB:0})),modValues:[0,0,0,0]},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{amount:0,limit:0,pan:128},mixer:{dry:192,modFx:0,delay:0,reverb:0},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('FM')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: exact FMSynth read/copy/clone output`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),fm=api.readInstrument(input);input.fill(0);
 for(const v of [fm,fm.clone(),new api.FMSynth(fm),new api.FMSynth(fm).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(fm);out.fill(0);equal(api.writeInstrument(fm),expected);assert.equal(new api.FMSynth(fm).metadata.source,undefined);
 });
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh FMSynth default reconstruction`,()=>equal(api.writeInstrument(new api.FMSynth(options(),{schemaVersion})),bytes('FM_DEFAULT',fw)));
test('FM_PARAMS recreated through public constructors and setters',()=>{
 const v=options('FM_PARAMS');Object.assign(v,{transpose:false,tableTick:2,eqIndex:127});
 v.parameters={algorithm:11,operators:[1,15,16,76].map((shape,i)=>({shape,ratio:99-i*2,ratioFine:98-i*2,level:255-i*2,feedback:254-i*2,modA:i+1,modB:i+13})),modValues:[247,246,245,244]};v.filter={type:7,cutoff:243,resonance:242};
 v.amplifier={amount:241,limit:8,pan:240};v.mixer={dry:239,modFx:238,delay:237,reverb:236};
 equal(api.writeInstrument(new api.FMSynth(v,{schemaVersion:'6.0.1'})),bytes('FM_PARAMS'));
 const fm=new api.FMSynth(options(),{schemaVersion:'6.0.1'});
 for(const key of ['name','transpose','tableTick','eqIndex'])fm[key]=v[key];
 fm.parameters.algorithm=v.parameters.algorithm;
 for(let i=0;i<4;i++){for(const [field,value]of Object.entries(v.parameters.operators[i]))fm.parameters.operators[i][field]=value;fm.parameters.setModValue(i,v.parameters.modValues[i]);}
 for(const key of ['filter','amplifier','mixer'])for(const [field,value]of Object.entries(v[key]))fm[key][field]=value;
 equal(api.writeInstrument(fm),bytes('FM_PARAMS'));
});
test('FMSynth Table authoring retains numeric FX without resolving commands',()=>{
 const s=new api.FMSynth(options('FM_TABLE'),{schemaVersion:'6.0.1'});
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,166],[167,142,143],[144,145,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('FM_TABLE'));
});
test('FMSynth modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=new api.FMSynth(options('FM_MODS_A'),{schemaVersion:'6.0.1'});
 a.setModulator(0,14,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,13,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,12,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,11,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('FM_MODS_A'));
 const b=new api.FMSynth(options('FM_MODS_B'),{schemaVersion:'6.0.1'});
 b.setModulator(0,14,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,13,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('FM_MODS_B'));
});

test('FMSynth unknown record bytes, enum codes and stored table values survive edits and copies',()=>{
 const b=bytes('FM_DEFAULT');for(const [i,v]of [[15,255],[27,7],[29,55],[30,66],[31,77],[32,254],[33,253],[37,250],[38,251],[53,252],[57,253],[65,250],[69,251],[75,13],[76,200],[82,99],[101,42],[228,43],[230,200],[231,254]])b[i]=v;
 const fm=api.readInstrument(b);for(const v of [fm,fm.clone(),new api.FMSynth(fm)])equal(api.writeInstrument(v),b);
 fm.parameters=fm.parameters.clone();fm.filter=fm.filter.clone();fm.amplifier=fm.amplifier.clone();equal(api.writeInstrument(fm),b);
 fm.parameters.operators[0].level=23;const expected=Buffer.from(b);expected[45]=23;equal(api.writeInstrument(fm),expected);
 assert.throws(()=>{fm.parameters.algorithm=254},api.M8ValidationError);
});
test('embedded FMSynth exports exact record and current Table with independent Song cloning',()=>{
 const source=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_FM_A.m8s`),song=api.readSong(source),fm=song.instruments[0];
 assert.equal(fm.type,'fm_synth');const out=api.writeInstrument(fm);equal(out.subarray(14,229),fm.metadata.source.bytes);
 equal(api.writeInstrument(song.clone().instruments[0]),out);fm.table.rows[0].fx1.value=17;
 const edited=api.writeInstrument(fm),expected=Buffer.from(out);expected[232]=17;equal(edited,expected);equal(song.metadata.source.bytes,source);
});
