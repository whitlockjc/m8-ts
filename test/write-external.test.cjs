const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
function options(name='EXT_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{input:0,port:1,channel:1,bank:null,programChange:null,cca:{cc:1,value:null},ccb:{cc:2,value:null},ccc:{cc:3,value:null},ccd:{cc:4,value:null}},
 filter:{type:0,cutoff:255,resonance:0},amplifier:{amount:0,limit:0,pan:128},mixer:{dry:192,modFx:0,delay:0,reverb:0},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('EXT')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: exact External read/copy/clone output`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),ext=api.readInstrument(input);input.fill(0);
 for(const v of [ext,ext.clone(),new api.External(ext),new api.External(ext).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(ext);out.fill(0);equal(api.writeInstrument(ext),expected);assert.equal(new api.External(ext).metadata.source,undefined);
 });
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh External default reconstruction`,()=>equal(api.writeInstrument(new api.External(options(),{schemaVersion})),bytes('EXT_DEFAULT',fw)));
test('EXT_PARAMS recreated through public constructors and setters',()=>{
 const v=options('EXT_PARAMS');Object.assign(v,{transpose:false,tableTick:2,eqIndex:127});
 Object.assign(v.parameters,{input:8,port:3,channel:16,bank:127,programChange:126,cca:{cc:125,value:124},ccd:{cc:123,value:122}});v.filter={type:7,cutoff:254,resonance:253};
 v.amplifier={amount:252,limit:8,pan:251};v.mixer={dry:250,modFx:249,delay:248,reverb:247};
 equal(api.writeInstrument(new api.External(v,{schemaVersion:'6.0.1'})),bytes('EXT_PARAMS'));
 const ext=new api.External(options(),{schemaVersion:'6.0.1'});
 for(const key of ['name','transpose','tableTick','eqIndex'])ext[key]=v[key];
 for(const key of ['input','port','channel','bank','programChange'])ext.parameters[key]=v.parameters[key];
 for(const key of ['cca','ccb','ccc','ccd'])for(const field of ['cc','value'])ext.parameters[key][field]=v.parameters[key][field];
 for(const key of ['filter','amplifier','mixer'])for(const [field,value]of Object.entries(v[key]))ext[key][field]=value;
 equal(api.writeInstrument(ext),bytes('EXT_PARAMS'));
});
test('External Table authoring retains numeric FX without resolving commands',()=>{
 const s=new api.External(options('EXT_TABLE'),{schemaVersion:'6.0.1'});
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,166],[167,142,143],[144,145,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('EXT_TABLE'));
});
test('External modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=new api.External(options('EXT_MODS_A'),{schemaVersion:'6.0.1'});
 a.setModulator(0,13,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,12,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,11,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,10,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('EXT_MODS_A'));
 const b=new api.External(options('EXT_MODS_B'),{schemaVersion:'6.0.1'});
 b.setModulator(0,13,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,12,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('EXT_MODS_B'));
});

test('External unknown record bytes, enum codes and stored table values survive edits and copies',()=>{
 const b=bytes('EXT_DEFAULT');for(const [i,v]of [[15,255],[27,7],[29,55],[30,66],[31,77],[32,254],[33,253],[34,250],[35,249],[36,248],[37,247],[38,246],[45,250],[49,251],[55,12],[75,13],[76,200],[82,99],[101,42],[228,43],[230,200],[231,254]])b[i]=v;
 const ext=api.readInstrument(b);for(const v of [ext,ext.clone(),new api.External(ext)])equal(api.writeInstrument(v),b);
 ext.parameters=ext.parameters.clone();ext.filter=ext.filter.clone();ext.amplifier=ext.amplifier.clone();equal(api.writeInstrument(ext),b);
 ext.parameters.ccb.value=23;const expected=Buffer.from(b);expected[40]=23;equal(api.writeInstrument(ext),expected);
 assert.throws(()=>{ext.parameters.input=254},api.M8ValidationError);
});
test('embedded External exports exact record and current Table with independent Song cloning',()=>{
 const source=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_EXT_A.m8s`),song=api.readSong(source),ext=song.instruments[0];
 assert.equal(ext.type,'external');const out=api.writeInstrument(ext);equal(out.subarray(14,229),ext.metadata.source.bytes);
 equal(api.writeInstrument(song.clone().instruments[0]),out);ext.table.rows[0].fx1.value=17;
 const edited=api.writeInstrument(ext),expected=Buffer.from(out);expected[232]=17;equal(edited,expected);equal(song.metadata.source.bytes,source);
});

test('External CCA through CCD values, unset choices and copies use exact storage fields',()=>{
 const ext=new api.External(options(),{schemaVersion:'6.0.2'}),expected=bytes('EXT_DEFAULT','6.6.x');
 ext.parameters.bank=0;ext.parameters.programChange=0;expected[35]=0;expected[36]=0;
 for(const [i,key]of ['cca','ccb','ccc','ccd'].entries()) {ext.parameters[key].cc=120+i;ext.parameters[key].value=0;expected[37+i*2]=120+i;expected[38+i*2]=0;}
 equal(api.writeInstrument(ext),expected);equal(api.writeInstrument(ext.clone()),expected);
 ext.parameters.bank=null;ext.parameters.programChange=null;expected[35]=255;expected[36]=255;
 for(const [i,key]of ['cca','ccb','ccc','ccd'].entries()){ext.parameters[key].value=null;expected[38+i*2]=255;}
 equal(api.writeInstrument(ext),expected);
 ext.parameters.cca=ext.parameters.ccd.clone();expected[37]=123;equal(api.writeInstrument(ext),expected);
});
