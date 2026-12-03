'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {midiOutView}=require('../dist/src/midi-out');
 const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=require('../dist/src');
const {root}=require('../scripts/source.cjs');
const bytesFor=(name='MID_DEFAULT',range='6.5.x')=>fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`);
const input=()=>({port:1,channel:1,bank:null,programChange:null,...Object.fromEntries(['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'].map((name,i)=>[name,{cc:i+1,value:null}]))});
const numeric=p=>({port:p.port.value,channel:p.channel,bank:p.bank,programChange:p.programChange,...Object.fromEntries(['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'].map(name=>[name,{cc:p[name].cc,value:p[name].value}]))});
for(const range of ['6.5.x','6.6.x'])for(const name of range==='6.5.x'?['MID_DEFAULT','MID_PARAMS','MID_MODS_A','MID_MODS_B','MID_TABLE']:['MID_DEFAULT'])test(`editable MIDIOut fixture ${range} ${name}`,()=>{
 const bytes=bytesFor(name,range),i=api.readInstrument(bytes),p=i.parameters;
 assert.ok(p instanceof api.MIDIOutParameters);assert.equal('customCcs' in p,false);assert.ok(['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'].every(name=>p[name] instanceof api.CustomCC));
 const expected=midiOutView(api.parseM8(bytes)).parameters;
 const {customCcs,...fields}=expected;assert.deepEqual({...numeric(p),port:p.port},{...fields,...Object.fromEntries(['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'].map((name,i)=>[name,customCcs[i]]))});
 const source=i.metadata.source.bytes;
 p.port=api.MIDIOutParameters.resolvePort('INTERNAL').value;
 p.channel=16;p.bank=0;p.programChange=127;p.cca.cc=74;p.cca.value=64;
 for(const q of [p.clone(),new api.MIDIOutParameters(p),i.clone().parameters,fixtureConstruct(api.MIDIOut, i).parameters]){
  assert.deepEqual(numeric(q),numeric(p));assert.notEqual(q.cca,p.cca);
  q.channel=2;q.cca.value=1;assert.equal(p.channel,16);assert.equal(p.cca.value,64);
 }
 const cc=p.cca.clone();cc.cc=12;assert.equal(p.cca.cc,74);
 assert.deepEqual(i.metadata.source.bytes,source);i.name='EDIT';assert.equal(p.channel,16);
 i.parameters=p;assert.notEqual(i.parameters,p);assert.deepEqual(i.parameters,p);assert.throws(()=>{p.customCcs=[]},TypeError);
 p.cca=cc;assert.notEqual(p.cca,cc);for(const name of ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj']){p[name]=cc;assert.notEqual(p[name],cc);assert.throws(()=>{delete p[name]},TypeError);}assert.throws(()=>{p.cck=cc},TypeError);
});
test('all input and port codes resolve, but authoring accepts known options only',()=>{
 const p=new api.MIDIOutParameters(input());
 for(const [key,resolve,max] of [['port',api.MIDIOutParameters.resolvePort,3]]){
  for(let code=0;code<256;code++){
   const choice=resolve(code);assert.equal(choice.value,code);assert.ok(Object.isFrozen(choice));
   if(code<=max){p[key]=code;assert.equal(p[key].known,true);assert.deepEqual(resolve(choice.label),choice);assert.deepEqual(resolve(choice.id),choice);assert.equal(new api.MIDIOutParameters({...input(),[key]:code})[key].value,code);}
   else{const before=p[key];assert.equal(choice.known,false);assert.throws(()=>{p[key]=code},api.M8ValidationError);assert.deepEqual(p[key],before);assert.throws(()=>new api.MIDIOutParameters({...input(),[key]:code}),api.M8ValidationError);}
  }
  for(const value of [null,undefined,{},true,-1,256,0.5,NaN,'unknown'])assert.throws(()=>resolve(value),api.M8ValidationError);
  assert.throws(()=>{p[key]=resolve(0).label},api.M8ValidationError);
 }
 assert.equal(api.MIDIOutParameters.resolvePort(0).label,'MIDI+USB');
});
test('MIDI authoring limits are enforced atomically in constructors and setters',()=>{
 const p=new api.MIDIOutParameters(input());
 const invalid=[null,undefined,'1',true,{},NaN,Infinity,0.5,-1,256];
 for(const value of [...invalid,0,17,127,255]){const before=numeric(p);assert.throws(()=>{p.channel=value},api.M8ValidationError);assert.deepEqual(numeric(p),before);if(value!==undefined)assert.throws(()=>new api.MIDIOutParameters({...input(),channel:value}),api.M8ValidationError);}
 for(const value of [1,16])p.channel=value;
 for(const key of ['bank','programChange']){
  for(const value of [0,127,null]){p[key]=value;assert.equal(p[key],value);assert.equal(new api.MIDIOutParameters({...input(),[key]:value})[key],value);}
  for(const value of [...invalid.filter(v=>v!==null),128,254,255]){const before=p[key];assert.throws(()=>{p[key]=value},api.M8ValidationError);assert.equal(p[key],before);if(value!==undefined)assert.throws(()=>new api.MIDIOutParameters({...input(),[key]:value}),api.M8ValidationError);}
 }
 for(const key of ['cc','value']){
  const cc=new api.CustomCC({cc:0,value:null}, 'midi_out');
  for(const value of [0,127,null]){cc[key]=value;assert.equal(cc[key],value);assert.equal(new api.CustomCC({cc:0,value:null,[key]:value}, 'midi_out')[key],value);}
  for(const value of [...invalid.filter(v=>v!==null),128,254,255]){const before={...cc};assert.throws(()=>{cc[key]=value},api.M8ValidationError);assert.deepEqual({...cc},before);if(value!==undefined)assert.throws(()=>new api.CustomCC({cc:0,value:null,[key]:value}, 'midi_out'),api.M8ValidationError);const v=input();v.cca[key]=value;if(value!==undefined)assert.throws(()=>new api.MIDIOutParameters(v),api.M8ValidationError);}
 }
});
test('constructor inputs are detached, complete and correctly typed',()=>{
 const v=input(),p=new api.MIDIOutParameters(v);v.cca.cc=77;assert.equal(p.cca.cc,1);
 for(const name of ['cca','ccb','ccc','ccd','cce','ccf','ccg','cch','cci','ccj'])for(const bad of [null,0,[]])assert.throws(()=>new api.MIDIOutParameters({...input(),[name]:bad}),api.M8ValidationError);
 assert.throws(()=>new api.MIDIOutParameters({...input(),customCcs:[]}),api.M8ValidationError);
 for(const key of Object.keys(input())){const v=input();delete v[key];assert.doesNotThrow(()=>new api.MIDIOutParameters(v));}
 assert.throws(()=>new api.MIDIOutParameters({...input(),extra:1}),api.M8ValidationError);
 assert.throws(()=>new api.CustomCC({cc:1,value:null,extra:1}, 'midi_out'),api.M8ValidationError);
 const copied=new api.CustomCC(p.cca);copied.value=2;assert.equal(p.cca.value,null);
});
for(const range of ['6.5.x','6.6.x'])test(`unknown stored bytes survive reads, unrelated edits and copy paths ${range}`,()=>{
 for(let value=0;value<256;value++){
  const b=bytesFor('MID_DEFAULT',range);for(const offset of [0x1d,0x1e,0x1f,0x22,0x26,0x27])b[offset]=value;
  const i=api.readInstrument(b),p=i.parameters,optional=value===255?null:value;
  assert.equal(p.port.value,value);assert.equal(p.channel,value);assert.equal(p.bank,optional);assert.equal(p.programChange,optional);assert.equal(p.cca.cc,optional);assert.equal(p.cca.value,optional);
  for(const q of [p.clone(),new api.MIDIOutParameters(p),i.clone().parameters,fixtureConstruct(api.MIDIOut, i).parameters])assert.deepEqual(numeric(q),numeric(p));
  const cc=new api.CustomCC(p.cca);assert.equal(cc.cc,optional);assert.equal(cc.value,optional);
  const before=numeric(p);p.ccb.value=0;i.name='EDIT';assert.equal(p.bank,optional);assert.equal(p.channel,value);
  p.port=1;assert.equal(p.cca.cc,optional);
  if(value>127){assert.throws(()=>{cc.cc=value},api.M8ValidationError);cc.value=1;assert.equal(cc.cc,optional);}
  if(value>127&&value<255)assert.throws(()=>{p.bank=value},api.M8ValidationError);
  assert.deepEqual(Buffer.from(i.metadata.source.bytes),b.subarray(14,229));
  if(value>3 || value===0)assert.throws(()=>new api.MIDIOutParameters(before),api.M8ValidationError);
 }
});
for(const range of ['6.5.x','6.6.x'])test(`embedded MIDIOut copy/edit independence ${range}`,()=>{
 const b=bytesFor('MID_DEFAULT',range);b[0x1d]=254;b[0x1e]=0;b[0x26]=255;b[0x27]=200;
 const songBytes=fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`);b.copy(songBytes,80446,14,229);
 const song=api.readSong(songBytes),copy=fixtureConstruct(api.Song, song),p=song.instruments[0].parameters,q=copy.instruments[0].parameters;
 assert.ok(p instanceof api.MIDIOutParameters);assert.deepEqual(numeric(p),numeric(q));assert.equal(q.port.value,254);assert.equal(q.channel,0);assert.equal(q.cca.value,200);
 p.channel=16;p.cca.value=null;assert.equal(q.channel,0);assert.equal(q.cca.value,200);
 q.cca.cc=74;assert.equal(p.cca.cc,null);
});

test('MIDI Out CC unset fields are independent and External remains strict',()=>{
 const cc=new api.CustomCC({cc:74,value:64}, 'midi_out');
 cc.cc=null;assert.equal(cc.value,64);cc.cc=74;cc.value=null;assert.equal(cc.cc,74);
 assert.throws(()=>new api.CustomCC({cc:null,value:0},'external'),api.M8ValidationError);
 const ext=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/EXT_DEFAULT.m8i`));
 assert.throws(()=>{ext.parameters.cca.cc=null},api.M8ValidationError);
});

test('shared CustomCC binds to its container and copies retain policy',()=>{
 const external=api.readInstrument(fs.readFileSync(`${root}/fixtures/6.5.x/instruments/EXT_DEFAULT.m8i`)).parameters;
 const explicitlyNullable=new api.CustomCC(external.cca,'midi_out');explicitlyNullable.cc=null;
 const midi=new api.MIDIOutParameters({...input(),cca:external.cca});
 assert.ok(midi.cca instanceof api.CustomCC);midi.cca.cc=null;
 for(const copy of [midi.cca.clone(),new api.CustomCC(midi.cca)]){copy.cc=74;copy.cc=null;assert.equal(copy.cc,null);}
 for(const copy of [external.cca.clone(),new api.CustomCC(external.cca)])assert.throws(()=>{copy.cc=null},api.M8ValidationError);
 assert.throws(()=>new api.ExternalParameters({...external,input:external.input.value,port:external.port.value,cca:midi.cca}),api.M8ValidationError);
 midi.cca.cc=74;
 const rebound=new api.ExternalParameters({...external,input:external.input.value,port:external.port.value,cca:midi.cca});
 assert.equal(rebound.cca.cc,74);assert.throws(()=>{rebound.cca.cc=null},api.M8ValidationError);
 midi.cca.cc=null;assert.equal(rebound.cca.cc,74);
 for(const type of [null,'sampler','',1,{}])assert.throws(()=>new api.CustomCC({cc:74,value:64},type),api.M8ValidationError);
});
