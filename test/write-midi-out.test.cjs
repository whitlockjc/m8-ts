const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const bytes=(name,fw='6.5.x')=>fs.readFileSync(`${root}/fixtures/${fw}/instruments/${name}.m8i`);
const equal=(a,b)=>assert.deepEqual(Buffer.from(a),Buffer.from(b));
function options(name='MID_DEFAULT') {return {name,transpose:true,tableTick:1,eqIndex:null,
 parameters:{port:0,channel:1,bank:null,programChange:null,...Object.fromEntries('abcdefghij'.split('').map(k=>['cc'+k,{cc:null,value:null}]))},
 modulators:[0,1,2,3].map(i=>({destination:0,amount:255,parameters:i<2?new api.AHDEnvelopeParameters({attack:0,hold:0,decay:128}):new api.LFOParameters({oscillator:0,trigger:0,frequency:16})})),
 table:{rows:Array.from({length:16},()=>({transpose:0,volume:null,fx1:{command:255,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}}))}};}
for(const fw of ['6.5.x','6.6.x'])for(const name of fs.readdirSync(`${root}/fixtures/${fw}/instruments`).filter(n=>n.startsWith('MID')&&n.endsWith('.m8i')))
 test(`${fw}/${name}: exact MIDIOut read/copy/clone output`,()=>{
 const input=bytes(name.slice(0,-4),fw),expected=Buffer.from(input),mid=api.readInstrument(input);input.fill(0);
 for(const v of [mid,mid.clone(),new api.MIDIOut(mid),new api.MIDIOut(mid).clone()])equal(api.writeInstrument(v),expected);
 const out=api.writeInstrument(mid);out.fill(0);equal(api.writeInstrument(mid),expected);assert.equal(new api.MIDIOut(mid).metadata.source,undefined);
 });
for(const [fw,schemaVersion]of [['6.5.x','6.0.1'],['6.6.x','6.0.2']])test(`${fw} fresh MIDIOut default reconstruction`,()=>equal(api.writeInstrument(new api.MIDIOut(options(),{schemaVersion})),bytes('MID_DEFAULT',fw)));
test('MID_PARAMS recreated through public constructors and setters',()=>{
 const v=options('MID_PARAMS');Object.assign(v,{transpose:false,tableTick:2,eqIndex:null});
 Object.assign(v.parameters,{port:3,channel:16,bank:127,programChange:126,cca:{cc:125,value:124},ccj:{cc:123,value:122}});
 equal(api.writeInstrument(new api.MIDIOut(v,{schemaVersion:'6.0.1'})),bytes('MID_PARAMS'));
 const mid=new api.MIDIOut(options(),{schemaVersion:'6.0.1'});
 for(const key of ['name','transpose','tableTick','eqIndex'])mid[key]=v[key];
 for(const key of ['port','channel','bank','programChange'])mid.parameters[key]=v.parameters[key];
 for(const key of 'abcdefghij'.split('').map(k=>'cc'+k))for(const field of ['cc','value'])mid.parameters[key][field]=v.parameters[key][field];
 equal(api.writeInstrument(mid),bytes('MID_PARAMS'));
});
test('MIDIOut Table authoring retains numeric FX without resolving commands',()=>{
 const s=new api.MIDIOut(options('MID_TABLE'),{schemaVersion:'6.0.1'});
 const commands=[[128,129,130],[131,132,133],[134,135,136],[137,138,139],[140,141,142],[143,255,255]];
 for(let i=0;i<16;i++){const row=s.table.rows[i];row.transpose=255-i;row.volume=127-i;for(let j=0;j<3;j++){const fx=row[`fx${j+1}`],command=commands[i]?.[j]??255;fx.command=command;fx.value=command===255?0:i*16+j+1;}}
 equal(api.writeInstrument(s),bytes('MID_TABLE'));
});
test('MIDIOut modulation authoring recreates both six-type coverage fixtures',()=>{
 const a=new api.MIDIOut(options('MID_MODS_A'),{schemaVersion:'6.0.1'});
 a.setModulator(0,14,254,new api.TrackingParameters({source:2,lowestValue:127,highestValue:126}));
 a.setModulator(1,13,253,new api.TriggerEnvelopeParameters({attack:252,hold:251,decay:250,source:135}));
 a.setModulator(2,12,249,new api.AHDEnvelopeParameters({attack:248,hold:247,decay:246}));
 a.setModulator(3,11,245,new api.ADSREnvelopeParameters({attack:244,decay:243,sustain:242,release:241}));
 equal(api.writeInstrument(a),bytes('MID_MODS_A'));
 const b=new api.MIDIOut(options('MID_MODS_B'),{schemaVersion:'6.0.1'});
 b.setModulator(0,14,254,new api.LFOParameters({oscillator:19,trigger:3,frequency:253}));
 b.setModulator(1,13,252,new api.DrumEnvelopeParameters({peak:251,body:250,decay:249}));
 equal(api.writeInstrument(b),bytes('MID_MODS_B'));
});

test('MIDIOut unknown record bytes, enum codes and stored table values survive edits and copies',()=>{
 const b=bytes('MID_DEFAULT');for(const [i,v]of [[15,255],[27,7],[29,254],[30,250],[31,249],[32,55],[33,66],[34,248],[35,77],[36,88],[37,99],[38,247],[39,246],[58,12],[75,13],[76,200],[82,99],[101,42],[228,43],[230,200],[231,254]])b[i]=v;
 const mid=api.readInstrument(b);for(const v of [mid,mid.clone(),new api.MIDIOut(mid)])equal(api.writeInstrument(v),b);
 mid.parameters=mid.parameters.clone();assert.equal(mid.filter,null);assert.equal(mid.amplifier,null);assert.equal(mid.mixer,null);equal(api.writeInstrument(mid),b);
 mid.parameters.ccb.value=23;const expected=Buffer.from(b);expected[41]=23;equal(api.writeInstrument(mid),expected);
 assert.throws(()=>{mid.parameters.port=254},api.M8ValidationError);
});
test('embedded MIDIOut exports exact record and current Table with independent Song cloning',()=>{
 const source=fs.readFileSync(`${root}/fixtures/6.6.x/songs/MIDI_MID_A.m8s`),song=api.readSong(source),mid=song.instruments[0];
 assert.equal(mid.type,'midi_out');const out=api.writeInstrument(mid);equal(out.subarray(14,229),mid.metadata.source.bytes);
 equal(api.writeInstrument(song.clone().instruments[0]),out);mid.table.rows[0].fx1.value=17;
 const edited=api.writeInstrument(mid),expected=Buffer.from(out);expected[232]=17;equal(edited,expected);equal(song.metadata.source.bytes,source);
});


test('MIDI Out all ten CC pairs preserve zero/unset choices and independent replacement',()=>{
 const mid=new api.MIDIOut(options(),{schemaVersion:'6.0.2'}),expected=bytes('MID_DEFAULT','6.6.x');
 mid.parameters.bank=0;mid.parameters.programChange=0;expected[31]=0;expected[34]=0;
 for(const [i,key]of 'abcdefghij'.split('').map(k=>'cc'+k).entries()){mid.parameters[key].cc=i;mid.parameters[key].value=0;expected[38+i*2]=i;expected[39+i*2]=0;}
 equal(api.writeInstrument(mid),expected);equal(api.writeInstrument(mid.clone()),expected);
 mid.parameters.cca=mid.parameters.ccj.clone();expected[38]=9;equal(api.writeInstrument(mid),expected);
 mid.parameters.bank=null;mid.parameters.programChange=null;expected[31]=255;expected[34]=255;
 for(const [i,key]of 'abcdefghij'.split('').map(k=>'cc'+k).entries()){mid.parameters[key].cc=null;mid.parameters[key].value=null;expected[38+i*2]=255;expected[39+i*2]=255;}
 equal(api.writeInstrument(mid),expected);
});
test('MIDI Out parameter-owned unknown bytes follow copying, replacement and fresh authoring',()=>{
 const raw=bytes('MID_DEFAULT');for(const i of [32,33,35,36,37])raw[i]=i;
 const source=api.readInstrument(raw),target=new api.MIDIOut(options(),{schemaVersion:'6.0.1'});
 target.parameters=source.parameters.clone();equal(api.writeInstrument(target),raw);
 equal(api.writeInstrument(new api.MIDIOut({...options(),parameters:source.parameters},{schemaVersion:'6.0.1'})),raw);
 target.parameters=new api.MIDIOutParameters(options().parameters);equal(api.writeInstrument(target),bytes('MID_DEFAULT'));
 equal(api.writeInstrument(source),raw);
});
