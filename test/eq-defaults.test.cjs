'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{root}=require('../scripts/source.cjs');
const state=eq=>Object.fromEntries(['lowBand','midBand','highBand'].map(k=>[k,{type:eq[k].type.value,mode:eq[k].mode.value,frequency:eq[k].frequency,gain:eq[k].gain,q:eq[k].q}]));
for(const range of ['6.5.x','6.6.x'])test(`${range}: all EQ profiles match M8 fixture defaults`,()=>{
 const song=api.readSong(fs.readFileSync(`${root}/fixtures/${range}/songs/DEFAULT.m8s`));
 const roles={instrument:song.eqs[0],mixer:song.mixer.eq,modFX:song.effects.modFx.eq,delay:song.effects.delay.eq,reverb:song.effects.reverb.eq};
 for(const [profile,expected] of Object.entries(roles))assert.deepEqual(state(new api.EQ({profile})),state(expected));
});
test('profile overrides default only omitted or undefined fields and own independent bands',()=>{
 const eq=new api.EQ({profile:'delay',lowBand:{frequency:600,gain:0,mode:0},midBand:{q:undefined}}),defaults=new api.EQ({profile:'delay'});
 assert.deepEqual(state(eq),{...state(defaults),lowBand:{...state(defaults).lowBand,frequency:600}});
 eq.lowBand.gain=1;assert.equal(defaults.lowBand.gain,0);assert.equal(eq.midBand.gain,0);
 const copy=eq.clone();copy.lowBand.gain=2;assert.equal(eq.lowBand.gain,1);assert.equal('profile' in eq,false);
});
test('no implicit standalone role; malformed profiles and partial values reject',()=>{
 for(const input of [undefined,{},null,{lowBand:{}},{profile:null},{profile:'unknown'},{profile:'delay',bad:1},{profile:'delay',lowBand:null},{profile:'delay',lowBand:{bad:1}},{profile:'delay',lowBand:{gain:null}},{profile:'delay',lowBand:{frequency:19}}])assert.throws(()=>new api.EQ(input),api.M8ValidationError);
 assert.throws(()=>new api.EQBand({}),api.M8ValidationError);
 assert.throws(()=>new api.EQ({profile:'delay',lowBand:{bad:1}}),e=>e instanceof api.M8ValidationError && e.context==='EQ' && JSON.stringify(e.path)===JSON.stringify(['lowBand','bad']));
});
test('existing bands preserve unknown stored values even with an initialization profile',()=>{
 const {eqBandFromValues,eqBandStateOf}=require('../dist/src/models');
 const band=eqBandFromValues({...eqBandStateOf(new api.EQ({profile:'instrument'}).lowBand),type:api.EQBand.resolveType(31),mode:api.EQBand.resolveMode(7),frequency:65535,gainHundredths:-32768,gain:-327.68,q:255});
 const eq=new api.EQ({profile:'reverb',lowBand:band});
 assert.deepEqual(state(eq).lowBand,{type:31,mode:7,frequency:65535,gain:-327.68,q:255});
 assert.notEqual(eq.lowBand,band);assert.deepEqual(state(new api.EQ(eq)),state(eq));
});
