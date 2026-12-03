'use strict';
const {fixtureConstruct}=require('./schema-fixture-helpers.cjs');
const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/src'),{DomainObject}=require('../dist/src/models'),{root}=require('../scripts/source.cjs');
const classes=Object.entries(api).filter(([name,C])=>typeof C==='function' && C.prototype instanceof DomainObject && !['Instrument','Modulator'].includes(name));
const rejected=(run,path)=>assert.throws(run,e=>e instanceof api.M8ValidationError&&e.code==='INVALID_VALUE'&&diagnosticLocation(e).startsWith(path));
for(const [name,C] of classes)test(`${name} rejects forged copy inputs before touching their properties`,()=>{
 const fake=Object.create(C.prototype);
 Object.defineProperty(fake,'name',{get(){throw Error('forged getter must not run')}});
 rejected(()=>new C(fake),name);
 const clone=C.prototype.clone;
 if(typeof clone==='function'){let owner=C.prototype;while(!Object.hasOwn(owner,'clone'))owner=Object.getPrototypeOf(owner);rejected(()=>clone.call(fake),owner.constructor.name);rejected(()=>clone.call({}),owner.constructor.name);}
});
const read=(range,kind,file)=>api.readM8(fs.readFileSync(`${root}/fixtures/${range}/${kind}/${file}`));
for(const range of ['6.5.x','6.6.x'])test(`${range} nested forged copies reject atomically while genuine clones remain lossless`,()=>{
 const song=read(range,'songs','DEFAULT.m8s'),original=song.metadata.source.bytes;
 const fake=Object.create(api.Scale.prototype);fake.clone=()=>new api.Scale();
 const before=song.scales[0];rejected(()=>song.setScale(0,fake),'Song.scales[0]');assert.equal(song.scales[0],before);
 const {scale,key,metadata,...fields}=song;
 const forgedMixer=Object.create(api.Mixer.prototype);forgedMixer.clone=()=>song.mixer.clone();
 rejected(()=>fixtureConstruct(api.Song, {...fields,key:key.value,mixer:forgedMixer}),'Song.mixer');
 rejected(()=>new api.Scale({intervals:[Object.create(api.ScaleInterval.prototype),...Array.from({length:11},()=>({}))]}),'Scale.intervals[0]');
 const theme=read(range,'themes','DEFAULT.m8t'),{metadata:themeMetadata,...colors}=theme;rejected(()=>new api.Theme({...colors,background:Object.create(api.Color.prototype)}),'Theme.background');
 const copied=fixtureConstruct(api.Song, song),cloned=song.clone();
 assert.notEqual(copied.scales[0],song.scales[0]);assert.notEqual(cloned.instruments[0],song.instruments[0]);
 assert.deepEqual(Buffer.from(cloned.metadata.source.bytes),Buffer.from(original));assert.equal(copied.metadata.source,undefined);
 assert.deepEqual(Buffer.from(song.metadata.source.bytes),Buffer.from(original));
});
test('valid instances and supported subclasses copy independently; proxies and prototype descendants do not',()=>{
 class MyScale extends api.Scale {}
 const source=new MyScale({tune:442}),copy=new api.Scale(source),clone=source.clone();
 assert.equal(copy.tune,442);assert.equal(clone.tune,442);copy.tune=443;assert.equal(source.tune,442);
 for(const fake of [new Proxy(source,{}),Object.create(source),Object.create(api.Scale.prototype,Object.getOwnPropertyDescriptors(source)),Reflect.construct(DomainObject,[],api.Scale)])rejected(()=>new api.Scale(fake),'Scale');
 const color=new api.Color({r:1,g:2,b:3});assert.equal(new api.Color(color).r,1);
 rejected(()=>new api.Color(new Proxy(color,{})),'Color');
});
test('caller getter exceptions are preserved, not mistaken for forged inputs',()=>{
 const cause=new TypeError('caller getter');
 assert.throws(()=>new api.Scale({get name(){throw cause}}),e=>e===cause);
 assert.throws(()=>new api.Color({get r(){throw cause},g:0,b:0}),e=>e===cause);
});
