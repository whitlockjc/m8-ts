'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{DomainObject}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const load=(kind,file,range='6.6.x')=>api.readM8(fs.readFileSync(`${root}/fixtures/${range}/${kind}/${file}`));
const song=load('songs','DEFAULT.m8s');
const errorOf=fn=>{try{fn();}catch(e){assert.ok(e instanceof api.M8ValidationError);return e;}assert.fail('expected validation error');};
const check=(fn,context,path)=>{const e=errorOf(fn);assert.equal(e.context,context);assert.deepEqual(e.path,path);return e;};
const numeric=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v&&typeof v==='object'&&'value'in v?v.value:v]));

test('fixture-backed editable enum properties report their public field for wrong types and numeric bounds',()=>{
 const objects=[song,load('songs','MIDI_ALL.m8s')];
 for(const name of ['SAM','WAV','MAC','FM','HYP','EXT','MID'])objects.push(load('instruments',name+'_DEFAULT.m8i'));
 for(const name of ['SAM','WAV'])for(const suffix of ['MODS_A','MODS_B'])objects.push(load('instruments',`${name}_${suffix}.m8i`,'6.5.x'));
 objects.push(...objects.filter(x=>x instanceof api.Instrument&&x.modulators).flatMap(x=>x.modulators));
 const seen=new WeakSet(),covered=new Set();
 function walk(o){
  if(!o||typeof o!=='object'||ArrayBuffer.isView(o)||seen.has(o))return;seen.add(o);
  if(o instanceof DomainObject){
   const props=new Set();
   for(let p=o;p&&p!==Object.prototype;p=Object.getPrototypeOf(p))for(const [key,d] of Object.entries(Object.getOwnPropertyDescriptors(p))){
    if(props.has(key))continue;props.add(key);if(!d.set)continue;
    const before=o[key],label=`${o.constructor.name}.${key}`;
    if(!before||typeof before!=='object'||!('label'in before)||!('value'in before)||covered.has(label))continue;
    covered.add(label);
    for(const input of [Symbol('invalid'),-1,256,NaN,Infinity]){
     const e=errorOf(()=>{o[key]=input;});assert.deepEqual(e.path,[key],label);
     assert.equal(e.context,o.constructor.name,label);
     assert.deepEqual(o[key],before,label);
     if(e.cause){assert.ok(e.cause instanceof api.M8ValidationError);assert.equal(e.expected,e.cause.expected);}
    }
   }
  }
  if(Array.isArray(o)){if(o.length)walk(o[0]);return;}
  for(const key of Object.keys(o))if(!['instrument','metadata'].includes(key))walk(o[key]);
 }
 objects.forEach(walk);assert.ok(covered.size>=30,`only ${covered.size} enum setters reached`);
});

test('standalone resolvers keep method context while setters rebase the same failure',()=>{
 const direct=check(()=>api.SamplerParameters.resolvePlayMode(Symbol()),'SamplerParameters.resolvePlayMode',[]);
 const sampler=load('instruments','SAM_DEFAULT.m8i');
 const set=check(()=>{sampler.parameters.playMode=Symbol();},'SamplerParameters',['playMode']);
 assert.equal(set.cause.context,direct.context);assert.deepEqual(set.cause.path,[]);assert.equal(set.expected,direct.expected);
});

test('Theme child errors include each public color role and retain the Color cause',()=>{
 const {metadata,...colors}=load('themes','DEFAULT.m8t');
 for(const role of Object.keys(colors)){
  const input={...colors,[role]:{r:-1,g:0,b:0}};
  const e=check(()=>new api.Theme(input),'Theme',[role,'r']);
  assert.equal(e.cause.context,'Color');assert.deepEqual(e.cause.path,['r']);
  assert.equal(e.path.reduce((value,key)=>value[key],input),-1);
 }
});

test('all Phrase and Table constructor FX slots have public named paths',()=>{
 const fx={command:255,value:0};
 for(const C of [api.PhraseRow,api.TableRow])for(const slot of ['fx1','fx2','fx3']){
  const fields=C===api.PhraseRow?{note:255,instrument:null,volume:null}:{transpose:0,volume:null};
  const e=check(()=>new C({...fields,fx1:fx,fx2:fx,fx3:fx,[slot]:{...fx,value:256}}),C.name,[slot,'value']);
  assert.equal(e.cause.context,'FX');assert.deepEqual(e.cause.path,['value']);
 }
});

test('MIDI track and FM operator child validation retains numbered parent paths',()=>{
 for(let track=1;track<=8;track++){
  const e=check(()=>new api.MIDIInputParameters({mode:0,programChange:false,tracks:{...song.midiSettings.input.tracks,[track]:{channel:17,instrument:0}}}),
   'MIDIInputParameters',['tracks',track,'channel']);
  assert.equal(e.cause.context,'MIDITrackInputParameters');assert.deepEqual(e.cause.path,['channel']);
 }
 const source=load('instruments','FM_DEFAULT.m8i').parameters;
 for(let i=0;i<4;i++){
  const operators=source.operators.map(numeric);operators[i].ratio=100;
  const e=check(()=>new api.FMSynthParameters({algorithm:source.algorithm.value,operators,modValues:[...source.modValues]}),
   'FMSynthParameters',['operators',i,'ratio']);
  assert.equal(e.cause.context,'FMSynthOperatorParameters');assert.deepEqual(e.cause.path,['ratio']);
 }
});

test('invalid indices identify the called operation and its index argument',()=>{
 for(const [method,bank] of [['setScale','scales'],['setGroove','grooves'],['setEQ','eqs'],['setChain','chains'],['setPhrase','phrases'],['setTable','tables'],['setRow','rows'],['setInstrument','instruments']])
  check(()=>song[method](-1,song[bank][0]),'Song.'+method,['index']);
 for(const [C,bank] of [['Chain','chains'],['Phrase','phrases'],['Table','tables']])
  check(()=>song[bank][0].setRow(-1,song[bank][0].rows[0]),C+'.setRow',['index']);
 check(()=>song.grooves[0].setStep(-1,0),'Groove.setStep',['index']);
 check(()=>song.setMIDIMapping(-1,{}),'Song.setMIDIMapping',['index']);
 check(()=>song.clearMIDIMapping(-1),'Song.clearMIDIMapping',['index']);
 check(()=>song.scaleNoteDisplay(-1),'Song.scaleNoteDisplay',['index']);
 check(()=>new api.Scale().noteDisplay(-1,0),'Scale.noteDisplay',['index']);
 const instrument=load('instruments','FM_DEFAULT.m8i');
 check(()=>instrument.parameters.setModValue(-1,0),'FMSynthParameters.setModValue',['index']);
 check(()=>instrument.getModulator(-1),'Instrument.getModulator',['index']);
 check(()=>instrument.setModulator(-1,0,0,{}),'Instrument.setModulator',['index']);
});

test('container FX diagnostics name the requested operation without changing FX bytes',()=>{
 for(const [C,owner] of [['Table',song.tables[0]],['Phrase',song.phrases[0]]])for(const method of ['resolveFX','fxCommandDisplay']){
  check(()=>owner[method](-1,'fx1'),`${C}.${method}`,['row']);
  check(()=>owner[method](0,'fx4'),`${C}.${method}`,['slot']);
  check(()=>owner[method](0,'fx1',null),`${C}.${method}`,['instrument']);
 }
});

test('literal option names never become method contexts; explicit HSV and display operations retain theirs',()=>{
 for(const field of ['clone','resolveShape','setRow','noteDisplay','a.b','rows[3]'])
  check(()=>new api.Scale({[field]:1}),'Scale',[field]);
 for(const component of ['h','s','v'])check(()=>new api.Color({r:0,g:0,b:0}).setHSV({h:0,s:0,v:0,[component]:256}),'Color.setHSV',[component]);
 check(()=>api.display.hex(0,0),'display.hex',['width']);
 check(()=>api.display.boolean(1),'display.boolean',['value']);
});


test('public static resolvers retain their own operation context for type and range failures',()=>{
 let count=0;
 for(const [name,C] of Object.entries(api))if(typeof C==='function')for(const key of Object.getOwnPropertyNames(C))
  if(key.startsWith('resolve')&&typeof C[key]==='function'){
   for(const input of [Symbol(),-1,256]){
    const e=errorOf(()=>C[key](input,...(name==='ModFX'?[{schemaVersion:'6.6.2'}]:[])));assert.equal(e.context,`${name}.${key}`);
   }
   count++;
  }
 assert.ok(count>=40);
 check(()=>api.ModFX.resolveType(0,{schemaVersion:'bad'}),'ModFX.resolveType',['schemaVersion']);
 const mapping=load('songs','MIDI_ALL.m8s').midiMappings.find(Boolean);
 check(()=>mapping.resolveParameter(Symbol()),'MIDIMapping.resolveParameter',[]);
});


test('forged nested track and operator inputs retain numeric collection paths',()=>{
 const tracks={...song.midiSettings.input.tracks,3:Object.create(api.MIDITrackInputParameters.prototype)};
 const track=check(()=>new api.MIDIInputParameters({mode:0,programChange:false,tracks}),'MIDIInputParameters',['tracks',3]);
 assert.equal(track.cause.context,'MIDITrackInputParameters');
 const source=load('instruments','FM_DEFAULT.m8i').parameters;
 const operators=source.operators.map(numeric);operators[1]=Object.create(api.FMSynthOperatorParameters.prototype);
 const op=check(()=>new api.FMSynthParameters({algorithm:source.algorithm.value,operators,modValues:[...source.modValues]}),'FMSynthParameters',['operators',1]);
 assert.equal(op.cause.context,'FMSynthOperatorParameters');
});


test('FM operator authenticity checks validate the same captured entry they copy',()=>{
 const source=load('instruments','FM_DEFAULT.m8i').parameters,operators=source.operators.map(numeric);
 const first=operators[1];let reads=0;
 Object.defineProperty(operators,1,{get(){return ++reads===1?first:Object.create(api.FMSynthOperatorParameters.prototype);}});
 const copied=new api.FMSynthParameters({algorithm:source.algorithm.value,operators,modValues:[...source.modValues]});
 assert.equal(reads,1);assert.equal(copied.operators[1].ratio,first.ratio);
});
