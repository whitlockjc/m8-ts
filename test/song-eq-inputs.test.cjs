'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{eqBandStateOf}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const bytes=v=>fs.readFileSync(`${root}/fixtures/${v}/songs/DEFAULT.m8s`);
const load=v=>api.readSong(bytes(v));
const inputs=s=>{const {scale,key,metadata,...rest}=s;return {...rest,key:key.value};};
const b=()=>({type:0,mode:0,frequency:1000,gain:0.75,q:50});
const options=()=>({lowBand:b(),midBand:b(),highBand:b()});
const state=e=>['lowBand','midBand','highBand'].map(k=>eqBandStateOf(e[k]));
for(const v of ['6.5.x','6.6.x'])test(`${v} Song constructs mixed EQ options/instances with independent banks and bands`,()=>{
 const original=load(v),base=inputs(original),plain=options(),shared=new api.EQ(options()),bank=Array.from({length:128},(_,i)=>i%2?shared:plain);
 const song=fixtureConstruct(api.Song, {...base,eqs:bank});assert.equal(song.eqs.length,128);
 for(let i=0;i<128;i++){assert.ok(song.eqs[i] instanceof api.EQ);assert.deepEqual(state(song.eqs[i]),state(shared));assert.notEqual(song.eqs[i],shared);if(i)assert.notEqual(song.eqs[i],song.eqs[i-1]);}
 song.eqs[0].lowBand.gain=13;assert.equal(song.eqs[2].lowBand.gain,0.75);assert.equal(plain.lowBand.gain,0.75);
 song.eqs[1].midBand.frequency=2000;assert.equal(shared.midBand.frequency,1000);assert.equal(song.eqs[3].midBand.frequency,1000);
 plain.highBand.q=1;shared.highBand.q=2;bank[0]=shared;assert.equal(song.eqs[0].highBand.q,50);assert.equal(song.eqs[1].highBand.q,50);
 assert.deepEqual(state(song.mixer.eq),state(original.mixer.eq));assert.equal(song.metadata.source,undefined);
 const clone=song.clone();assert.deepEqual(state(clone.eqs[1]),state(song.eqs[1]));clone.eqs[1].lowBand.gain=5;assert.equal(song.eqs[1].lowBand.gain,0.75);
 assert.throws(()=>song.eqs.pop(),TypeError);assert.throws(()=>{song.eqs[0]=shared},TypeError);
});
test('invalid EQ banks, storage-shaped options, and authoring limits give indexed errors',()=>{
 const base=inputs(load('6.5.x'));
 for(const eqs of [null,[],base.eqs.slice(1),[...base.eqs,base.eqs[0]],Array(128)])assert.throws(()=>fixtureConstruct(api.Song, {...base,eqs}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).startsWith('Song.eqs'));
 const invalid=[null,undefined,0,'EQ',[],Object.create(api.EQ.prototype),{...options(),extra:0},{...options(),lowBand:Object.create(api.EQBand.prototype)},
  {lowBand:eqBandStateOf(base.eqs[0].lowBand),midBand:b(),highBand:b()}];
 for(const [field,value] of [['type',31],['mode',7],['frequency',19],['frequency',15001],['frequency',20.5],['gain',40.01],['gain',-40.01],['q',0],['q',100],['q',1.5],['gainHundredths',0],['display',{}]])invalid.push({...options(),lowBand:{...b(),[field]:value}});
 for(const entry of invalid){const eqs=[...base.eqs];eqs[3]=entry;assert.throws(()=>fixtureConstruct(api.Song, {...base,eqs}),e=>e instanceof api.M8ValidationError&&diagnosticLocation(e).startsWith('Song.eqs[3]'));}
 const eqs=[...base.eqs];eqs[4]={...options(),highBand:{...b(),q:0}};
 assert.throws(()=>fixtureConstruct(api.Song, {...base,eqs}),e=>diagnosticLocation(e)==='Song.eqs[4].highBand.q');
});
test('bank, EQ and band option getters are read once before copying',()=>{
 const base=inputs(load('6.5.x'));let banks=0,bands=0,freqs=0;
 const band={...b(),get frequency(){freqs++;return 1001;}};
 const entry={...options(),get lowBand(){bands++;return band;}};
 const song=fixtureConstruct(api.Song, {...base,get eqs(){banks++;return [entry,...base.eqs.slice(1)];}});
 assert.equal(banks,1);assert.equal(bands,1);assert.equal(freqs,1);assert.equal(song.eqs[0].lowBand.frequency,1001);
});
for(const v of ['6.5.x','6.6.x'])test(`${v} EQ instances and existing bands preserve stored outliers through Song authoring and clones`,()=>{
 const raw=bytes(v);raw[0x1b65e]=255;raw.writeUInt16LE(65535,0x1b65f);raw.writeInt16LE(-32768,0x1b661);raw[0x1b663]=255;
 const source=api.readSong(raw),outlier=source.mixer.eq,expected=state(outlier),base=inputs(source);
 const song=fixtureConstruct(api.Song, {...base,eqs:[outlier,{lowBand:outlier.lowBand,midBand:outlier.midBand,highBand:outlier.highBand},...base.eqs.slice(2)]});
 for(const copy of [song,fixtureConstruct(api.Song, song),song.clone(),fixtureConstruct(api.Song, inputs(song))])for(const i of [0,1]){
  assert.deepEqual(state(copy.eqs[i]),expected);assert.notEqual(copy.eqs[i],outlier);assert.notEqual(copy.eqs[i].lowBand,outlier.lowBand);
 }
 song.eqs[0].lowBand.q=25;assert.equal(song.eqs[0].lowBand.frequency,65535);assert.equal(song.eqs[0].lowBand.type.value,31);assert.equal(outlier.lowBand.q,255);
 assert.deepEqual(Buffer.from(source.clone().metadata.source.bytes),raw);assert.deepEqual(state(source.mixer.eq),expected);
});
