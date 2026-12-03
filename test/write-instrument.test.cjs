const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('SAM')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: exact read, copy and clone round-trips`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),instrument=api.readInstrument(input);input.fill(0);
 for(const v of [instrument,instrument.clone(),new api.Sampler(instrument),new api.Sampler(instrument).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(instrument);out.fill(0);equal(api.writeInstrument(instrument),expected);
 assert.equal(new api.Sampler(instrument).metadata.source,undefined);
 });
// Independent inputs transcribed from fixture YAML; no read/parse supplies authoring values.
function options(name='SAM_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{playMode:0,modeAmount:128,slice:0,start:0,loopStart:0,length:255,degrade:0,samplePath:''},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{amount:0,limit:0,pan:128},mixer:{dry:192,modFx:0,delay:0,reverb:0},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh default fixture reconstruction`,()=>equal(api.writeInstrument(new api.Sampler(options(),{schemaVersion})),bytes('SAM_DEFAULT',fw)));
for(const [name,playMode,modeAmount,start,loopStart,length,transpose]of [['SAM_PARAMS',8,252,255,254,253,false],['SAMS_PARAMS',11,255,254,253,252,false],['SAMB_PARAMS',14,255,254,253,252,true]]) {
 test(`${name} fresh construction and setter reconstruction`,()=>{
 const v=options(name);Object.assign(v,{transpose,tableTick:2,eqIndex:127});Object.assign(v.parameters,{playMode,modeAmount,slice:128,start,loopStart,length,degrade:251,samplePath:'/Samples/Kick.wav'});
 v.filter={type:7,cutoff:250,resonance:249};v.amplifier={amount:248,limit:8,pan:247};v.mixer={dry:246,modFx:245,delay:244,reverb:243};
 const made=new api.Sampler(v,{schemaVersion:'6.0.1'});equal(api.writeInstrument(made),bytes(name));
 const edited=new api.Sampler(options(),{schemaVersion:'6.0.1'});for(const key of ['name','transpose','tableTick','eqIndex'])edited[key]=v[key];
 for(const key of ['parameters','filter','amplifier','mixer'])for(const [field,value]of Object.entries(v[key]))edited[key][field]=value;
 equal(api.writeInstrument(edited),bytes(name));
 });
}
test('fresh Table authoring retains numeric FX without resolving commands',()=>{
 const s=new api.Sampler(options('SAM_TABLE'),{schemaVersion:'6.0.1'});
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,166],[167,142,143],[144,145,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('SAM_TABLE'));
});
test('unknown bytes, enum outliers and text padding survive component copying and edits',()=>{
 const b=bytes('SAM_DEFAULT');for(const [i,v]of [[15,255],[27,7],[29,55],[50,99],[76,200],[32,240],[33,254],[38,250],[42,251],[82,12],[88,13],[94,14],[100,15],[105,199]])b[i]=v;
 const s=api.readInstrument(b);for(const copy of [s,s.clone(),new api.Sampler(s)])equal(api.writeInstrument(copy),b);
 const copy=s.clone();copy.parameters=new api.SamplerParameters(s.parameters);copy.modulators[0].parameters=s.modulators[0].parameters.clone();equal(api.writeInstrument(copy),b);
 copy.parameters.start=9;const expected=Buffer.from(b);expected[34]=9;equal(api.writeInstrument(copy),expected);equal(api.writeInstrument(s),b);
 const target=new api.Sampler(options(),{schemaVersion:'6.0.1'});target.setModulator(2,0,255,s.modulators[0].parameters);assert.equal(api.writeInstrument(target)[94],12);
 copy.name='NEW';copy.parameters.samplePath='/A';const out=api.writeInstrument(copy);equal(out.subarray(15,27),Buffer.from([78,69,87,0,0,0,0,0,0,0,0,0]));equal(out.subarray(101,229),Buffer.concat([Buffer.from('/A'),Buffer.alloc(126)]));
});
test('embedded Sampler exports record and current owned table without modifying Song',()=>{
 for(const fw of ['6.5.x','6.6.x']){
 const b=fs.readFileSync(`${root}/fixtures/${fw}/songs/DEFAULT.m8s`),song=api.readSong(b);
 const source=api.readInstrument(bytes('SAM_DEFAULT',fw));song.setInstrument(0,source);
 const inst=song.instruments[0];inst.table.rows[0].fx1.value=42;
 const out=api.writeInstrument(inst),expected=bytes('SAM_DEFAULT',fw);expected[232]=42;equal(out,expected);
 const clone=song.clone();equal(api.writeInstrument(clone.instruments[0]),out);equal(song.metadata.source.bytes,b);
 }
 const b=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_SAM_A.m8s`),song=api.readSong(b),inst=song.instruments[0];
 const out=api.writeInstrument(inst);equal(out.subarray(14,229),inst.metadata.source.bytes);equal(api.writeInstrument(song.clone().instruments[0]),out);
});
test('writer validates genuine instances',()=>{
 for(const v of [null,undefined,{},new api.Scale(),Object.create(api.Sampler.prototype),new Proxy(new api.Sampler(options(),{schemaVersion:'6.0.1'}),{})])
 assert.throws(()=>api.writeInstrument(v),e=>e instanceof api.M8ValidationError&&e.context==='writeInstrument'&&e.path.join('.')==='instrument');
});
test('fresh modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=new api.Sampler(options('SAM_MODS_A'),{schemaVersion:'6.0.1'});
 a.setModulator(0,13,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,12,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,11,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,10,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('SAM_MODS_A'));
 const b=new api.Sampler(options('SAM_MODS_B'),{schemaVersion:'6.0.1'});
 b.setModulator(0,13,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,12,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('SAM_MODS_B'));
});
test('parameter copies carry hidden bytes independently across owners and instrument types',()=>{
 const raw=bytes('SAM_DEFAULT');raw[110]=77;raw[82]=88;const source=api.readInstrument(raw);
 const target=new api.Sampler({...options(),parameters:source.parameters,modulators:source.modulators},{schemaVersion:'6.0.1'});
 assert.equal(api.writeInstrument(target)[110],77);assert.equal(api.writeInstrument(target)[82],88);
 const wavBytes=bytes('WAV_DEFAULT');wavBytes[82]=99;const wav=api.readInstrument(wavBytes);
 target.setModulator(0,0,255,wav.modulators[0].parameters.clone());assert.equal(api.writeInstrument(target)[82],99);
 const fresh=new api.AHDEnvelopeParameters({attack:1,hold:2,decay:3});target.modulators[0].parameters=fresh;
 assert.equal(api.writeInstrument(target)[82],255);
});
test('stored Table outliers and fresh parameter replacement remain distinct',()=>{
 const raw=bytes('SAM_DEFAULT');raw[230]=200;raw[231]=254;raw[232]=255;raw[120]=42;
 const s=api.readInstrument(raw);equal(api.writeInstrument(s),raw);equal(api.writeInstrument(new api.Sampler(s)),raw);
 s.parameters=new api.SamplerParameters(options().parameters);
 const expected=Buffer.from(raw);expected.fill(0,101,229);equal(api.writeInstrument(s),expected);
});
