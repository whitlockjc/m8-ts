const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
function options(name='MAC_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{shape:0,timbre:128,color:128,degrade:0,redux:0},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{amount:0,limit:0,pan:128},mixer:{dry:192,modFx:0,delay:0,reverb:0},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('MAC')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: exact Macrosynth read/copy/clone output`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),macro=api.readInstrument(input);input.fill(0);
 for(const v of [macro,macro.clone(),new api.Macrosynth(macro),new api.Macrosynth(macro).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(macro);out.fill(0);equal(api.writeInstrument(macro),expected);assert.equal(new api.Macrosynth(macro).metadata.source,undefined);
 });
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh Macrosynth default reconstruction`,()=>equal(api.writeInstrument(new api.Macrosynth(options(),{schemaVersion})),bytes('MAC_DEFAULT',fw)));
test('MAC_PARAMS recreated through public constructors and setters',()=>{
 const v=options('MAC_PARAMS');Object.assign(v,{transpose:false,tableTick:2,eqIndex:127});
 v.parameters={shape:47,timbre:255,color:254,degrade:253,redux:252};v.filter={type:7,cutoff:251,resonance:250};
 v.amplifier={amount:249,limit:8,pan:248};v.mixer={dry:247,modFx:246,delay:245,reverb:244};
 equal(api.writeInstrument(new api.Macrosynth(v,{schemaVersion:'6.0.1'})),bytes('MAC_PARAMS'));
 const macro=new api.Macrosynth(options(),{schemaVersion:'6.0.1'});
 for(const key of ['name','transpose','tableTick','eqIndex'])macro[key]=v[key];
 for(const key of ['parameters','filter','amplifier','mixer'])for(const [field,value]of Object.entries(v[key]))macro[key][field]=value;
 equal(api.writeInstrument(macro),bytes('MAC_PARAMS'));
});
test('Macrosynth Table authoring retains numeric FX without resolving commands',()=>{
 const s=new api.Macrosynth(options('MAC_TABLE'),{schemaVersion:'6.0.1'});
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,166],[167,142,143],[144,145,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('MAC_TABLE'));
});
test('Macrosynth modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=new api.Macrosynth(options('MAC_MODS_A'),{schemaVersion:'6.0.1'});
 a.setModulator(0,14,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,13,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,12,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,11,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('MAC_MODS_A'));
 const b=new api.Macrosynth(options('MAC_MODS_B'),{schemaVersion:'6.0.1'});
 b.setModulator(0,14,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,13,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('MAC_MODS_B'));
});

test('Macrosynth unknown record bytes, enum codes and stored table values survive edits and copies',()=>{
 const b=bytes('MAC_DEFAULT');for(const [i,v]of [[15,255],[27,7],[29,55],[30,66],[31,77],[32,254],[37,250],[41,251],[47,12],[75,13],[76,200],[82,99],[101,42],[228,43],[230,200],[231,254]])b[i]=v;
 const macro=api.readInstrument(b);for(const v of [macro,macro.clone(),new api.Macrosynth(macro)])equal(api.writeInstrument(v),b);
 macro.parameters=macro.parameters.clone();macro.filter=macro.filter.clone();macro.amplifier=macro.amplifier.clone();equal(api.writeInstrument(macro),b);
 macro.parameters.timbre=23;const expected=Buffer.from(b);expected[33]=23;equal(api.writeInstrument(macro),expected);
 assert.throws(()=>{macro.parameters.shape=254},api.M8ValidationError);
});
test('embedded Macrosynth exports exact record and current Table with independent Song cloning',()=>{
 const source=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_MAC_A.m8s`),song=api.readSong(source),macro=song.instruments[0];
 assert.equal(macro.type,'macrosynth');const out=api.writeInstrument(macro);equal(out.subarray(14,229),macro.metadata.source.bytes);
 equal(api.writeInstrument(song.clone().instruments[0]),out);macro.table.rows[0].fx1.value=17;
 const edited=api.writeInstrument(macro),expected=Buffer.from(out);expected[232]=17;equal(edited,expected);equal(song.metadata.source.bytes,source);
});
