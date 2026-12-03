'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const fx=()=>new api.FX({command:null,value:173});
const row=()=>new api.PhraseRow({note:null,instrument:null,volume:null,fx1:fx(),fx2:fx(),fx3:fx()});
const op=()=>new api.FMSynthOperatorParameters({shape:0,ratio:1,ratioFine:0,level:128,feedback:0,modA:null,modB:null});
const trig=()=>new api.TriggerEnvelopeParameters({attack:0,hold:0,decay:0,source:null});
const controls=[
 ['note',row,api.PhraseRow.resolveNote,255,'---'],
 ['modA',op,api.FMSynthOperatorParameters.resolveModA,0,'--'],
 ['modB',op,api.FMSynthOperatorParameters.resolveModB,0,'--'],
 ['source',trig,api.TriggerEnvelopeParameters.resolveSource,255,'--'],
];
for(const [field,create,resolve,sentinel,label] of controls)test(`${field}: explicit null, raw sentinel and names normalize consistently`,()=>{
 for(const input of [null,sentinel,'unset',label])assert.equal(resolve(input),null);
 const instance=create();assert.equal(instance[field],null);
 for(const value of [null,sentinel]){instance[field]=value;assert.equal(instance[field],null);assert.equal(instance.clone()[field],null);assert.equal(new instance.constructor(instance)[field],null);}
 const before=instance.clone();
 for(const value of [undefined,label,'unset',true,{},-1,256,0.5,NaN]){
  assert.throws(()=>{instance[field]=value},api.M8ValidationError);assert.deepEqual(instance,before);
 }
});
test('meaningful OFF and instrument zero remain values, not unset',()=>{
 assert.equal(api.PhraseRow.resolveNote(128).label,'OFF');
 assert.equal(api.TriggerEnvelopeParameters.resolveSource(0).id,'instrument_00');
 const p=trig();p.source=0;assert.equal(p.source.value,0);
 assert.equal(api.FMSynthOperatorParameters.resolveModA(0),null);
});
test('FX clearing changes only command and needs no instrument context',()=>{
 for(const input of [null,255,'unset','---'])assert.equal(api.FX.resolveCommand(input),null);
 const f=fx();
 for(const input of [null,'unset','---']){f.command=0x83;f.setCommand(input);assert.equal(f.command,null);assert.equal(f.value,173);assert.equal(f.commandDisplay(),'---');}
 f.command=255;assert.equal(f.command,null);assert.equal(f.clone().command,null);
 f.value=255;assert.equal(f.value,255);
 f.command=254;assert.equal(f.command,254);assert.equal(api.FX.resolveCommand(254).known,false);
 assert.throws(()=>{f.command='unset'},api.M8ValidationError);assert.equal(f.command,254);
 const phrase=new api.Phrase({rows:Array.from({length:16},row)});
 assert.deepEqual(phrase.resolveFX(0,'fx1'),{status:'unset'});
});
for(const firmware of ['6.5.x','6.6.x'])test(`${firmware}: nullable controls preserve standalone and Song fixture bytes`,()=>{
 for(const name of ['FM_DEFAULT','SAM_MODS_B']){
  // Modulator evidence is shared with 6.5.x when no separate export exists.
  const range=name==='SAM_MODS_B'?'6.5.x':firmware;
  const bytes=fs.readFileSync(`${root}/fixtures/${range}/instruments/${name}.m8i`),i=api.readInstrument(bytes);
  for(const copy of [i,i.clone(),new i.constructor(i)])assert.deepEqual(Buffer.from(api.writeInstrument(copy)),bytes);
  if(name==='FM_DEFAULT')for(const o of i.parameters.operators){assert.equal(o.modA,null);assert.equal(o.modB,null);}
 }
 const bytes=fs.readFileSync(`${root}/fixtures/${firmware}/songs/DEFAULT.m8s`),song=api.readSong(bytes);
 assert.equal(song.phrases[0].rows[0].note,null);assert.equal(song.phrases[0].rows[0].fx1.command,null);
 for(const copy of [song,song.clone(),new api.Song(song)])assert.deepEqual(Buffer.from(api.writeSong(copy)),bytes);
 const p=api.parseM8(api.writeSong(song));
 assert.equal(p.data.phrases[0].steps[0].note,255);
 assert.equal(p.data.phrases[0].steps[0].fx[0].command,255);
});
for(const firmware of ['6.5.x','6.6.x'])test(`${firmware}: clearing writes each field's own schema sentinel`,()=>{
 const load=name=>api.readInstrument(fs.readFileSync(`${root}/fixtures/${firmware}/instruments/${name}_DEFAULT.m8i`));
 const fm=load('FM');fm.parameters.operators[0].modA=1;fm.parameters.operators[0].modB=2;
 fm.parameters.operators[0].modA=null;fm.parameters.operators[0].modB=null;
 const f=api.parseM8(api.writeInstrument(fm)).data.instrument.body.params;
 assert.equal(f.operatorModA.operator1,0);assert.equal(f.operatorModB.operator1,0);
 const sampler=load('SAM');sampler.setModulator(0,0,128,new api.TriggerEnvelopeParameters({attack:0,hold:0,decay:0,source:0}));
 assert.equal(sampler.modulators[0].parameters.source.value,0);
 sampler.modulators[0].parameters.source=null;
 const output=api.writeInstrument(sampler),parsed=api.parseM8(output);
 assert.equal(parsed.data.instrument.body.modulators[0].params.source,255);
 assert.equal(api.readInstrument(output).modulators[0].parameters.source,null);
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/${firmware}/songs/DEFAULT.m8s`));
 const r=song.phrases[0].rows[0];r.note=128;r.fx1.command=0x83;r.fx1.value=173;
 r.note=null;r.fx1.setCommand(null);
 const s=api.parseM8(api.writeSong(song));
 assert.equal(s.data.phrases[0].steps[0].note,255);
 assert.deepEqual([s.data.phrases[0].steps[0].fx[0].command,s.data.phrases[0].steps[0].fx[0].value],[255,173]);
});
