const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
function options(name='HYP_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{currentChordIndex:0,shift:128,swarm:0,width:0,subosc:128,scaleIndex:0,chords:Array.from({length:16},()=>({intervals:Array.from({length:6},()=>({value:0,enabled:true}))}))},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{amount:0,limit:0,pan:128},mixer:{dry:192,modFx:0,delay:0,reverb:0},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}

function create(values=options(),schemaVersion='6.0.1') {
 const parameters=new api.HypersynthParameters({...values.parameters,...(schemaVersion==='6.0.2'?{shape:values.parameters.shape??0}:{})},{schemaVersion});
 return new api.Hypersynth({...values,parameters},{schemaVersion});
}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('HYP')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: lossless Hypersynth read/copy/clone`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),hyp=api.readInstrument(input);input.fill(0);
 for(const v of [hyp,hyp.clone(),new api.Hypersynth(hyp),new api.Hypersynth(hyp).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(hyp);out.fill(0);equal(api.writeInstrument(hyp),expected);assert.equal(new api.Hypersynth(hyp).metadata.source,undefined);
 });
for(const [fw,version]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh Hypersynth defaults`,()=>equal(api.writeInstrument(create(options(),version)),bytes('HYP_DEFAULT',fw)));
function modifiedOptions(name='HYP_PARAMS') {
 const v=options(name);Object.assign(v,{transpose:false,tableTick:2,eqIndex:127});
 Object.assign(v.parameters,{currentChordIndex:12,scaleIndex:255,shift:249,swarm:248,width:247,subosc:246});
 v.parameters.chords[0].intervals=[0,254,253,252,251,250].map((value,i)=>({value,enabled:i!==0}));
 v.parameters.chords[15].intervals=[1,2,3,4,5,0].map((value,i)=>({value,enabled:i!==5}));
 v.filter={type:7,cutoff:245,resonance:244};v.amplifier={amount:243,limit:8,pan:242};v.mixer={dry:241,modFx:240,delay:239,reverb:238};return v;
}
test('HYP_PARAMS public constructor and setter reconstruction',()=>{
 const v=modifiedOptions();equal(api.writeInstrument(create(v)),bytes('HYP_PARAMS'));
 const hyp=create();for(const key of ['name','transpose','tableTick','eqIndex'])hyp[key]=v[key];
 for(const key of ['filter','amplifier','mixer'])for(const [field,value]of Object.entries(v[key]))hyp[key][field]=value;
 for(const key of ['scaleIndex','shift','swarm','width','subosc'])hyp.parameters[key]=v.parameters[key];
 for(const slot of [0,15])for(let i=0;i<6;i++) {const interval=hyp.parameters.chords[slot][i],input=v.parameters.chords[slot].intervals[i];interval.value=input.value;if(!input.enabled)interval.disable();}
 hyp.parameters.currentChordIndex=12;equal(api.writeInstrument(hyp),bytes('HYP_PARAMS'));
});
for(const [name,shape]of [['HYP_EMB_A',0],['HYP_EMB_B',11],['HYP_SHAPE',11]])test(`${name} fresh schema 6.0.2 shape reconstruction`,()=>{
 const v=options(name);v.parameters.shape=shape;equal(api.writeInstrument(create(v,'6.0.2')),bytes(name,'6.6.x'));
 const hyp=create(options(),'6.0.2');hyp.name=name;hyp.parameters.shape=shape;equal(api.writeInstrument(hyp),bytes(name,'6.6.x'));
});
test('HYP_CHORD_A/B/C fresh construction and recorded public edit sequence',()=>{
 for(const letter of ['A','B','C']){
 const v=modifiedOptions('HYP_CHORD_'+letter);v.eqIndex=null;v.parameters.currentChordIndex=0;
 if(letter!=='A')v.parameters.chords[0].intervals[1].value=253;
 if(letter==='C')v.parameters.chords[0].intervals[0].enabled=true;
 equal(api.writeInstrument(create(v,'6.0.2')),bytes('HYP_CHORD_'+letter,'6.6.x'));
 }
 const hyp=api.readInstrument(bytes('HYP_CHORD_A','6.6.x'));hyp.name='HYP_CHORD_B';hyp.parameters.chords[0][1].value=253;
 equal(api.writeInstrument(hyp),bytes('HYP_CHORD_B','6.6.x'));
 hyp.name='HYP_CHORD_C';hyp.parameters.chords[0][0].enable();equal(api.writeInstrument(hyp),bytes('HYP_CHORD_C','6.6.x'));
});
test('Hypersynth Table authoring retains numeric FX without resolving commands',()=>{
 const s=create(options('HYP_TABLE'));
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,166],[167,142,143],[144,145,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('HYP_TABLE'));
});
test('Hypersynth modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=create(options('HYP_MODS_A'));
 a.setModulator(0,14,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,13,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,12,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,11,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('HYP_MODS_A'));
 const b=create(options('HYP_MODS_B'));
 b.setModulator(0,14,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,13,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('HYP_MODS_B'));
});


for(const fw of ['6.5.x','6.6.x'])test(`${fw} preserve chord mismatch, mask upper bits, unknown shape and opaque bytes`,()=>{
 const b=bytes('HYP_DEFAULT',fw);for(const [i,v]of [[29,99],[54,88],[57,250],[58,77],[76,200],[82,66],[101,128],[213,55],[228,44],[33,123],[34,124],[230,200]])b[i]=v;
 const hyp=api.readInstrument(b);for(const v of [hyp,hyp.clone(),new api.Hypersynth(hyp)])equal(api.writeInstrument(v),b);
 hyp.parameters=hyp.parameters.clone();equal(api.writeInstrument(hyp),b);
 hyp.parameters.chords[0][1].value=17;const expected=Buffer.from(b);expected[34]=17;expected[103]=17;equal(api.writeInstrument(hyp),expected);
 hyp.parameters.chords[0][0].enable();expected[101]=129;equal(api.writeInstrument(hyp),expected);
 hyp.parameters.currentChordIndex=1;expected[32]=1;expected.fill(0,33,39);equal(api.writeInstrument(hyp),expected);
 const outlier=Buffer.from(b);outlier[32]=254;const loaded=api.readInstrument(outlier);assert.equal(loaded.parameters.currentChord,undefined);equal(api.writeInstrument(loaded.clone()),outlier);
 if(fw==='6.5.x')assert.throws(()=>{hyp.parameters.shape=0},api.M8ValidationError);
 else assert.throws(()=>{hyp.parameters.shape=250},api.M8ValidationError);
});
for(const letter of ['A','B'])test(`HYP_EMB_${letter} embedded storage stays distinct from standalone export`,()=>{
 const source=fs.readFileSync(`${root}/fixtures/6.6.x/songs/HYP_EMB_${letter}.m8s`),song=api.readSong(source),hyp=song.instruments[127];
 const out=api.writeInstrument(hyp);equal(out.subarray(14,229),hyp.metadata.source.bytes);
 equal(api.writeInstrument(song.clone().instruments[127]),out);equal(song.metadata.source.bytes,source);
 const reread=api.readInstrument(out);assert.equal(reread.parameters.shape.value,letter==='A'?0:11);
});
