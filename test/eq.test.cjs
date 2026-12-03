const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const bytes=(name,range='6.5.x')=>fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`));
const cases=[
 ['EQS',0,[[20,-4000,1,'lowcut','mid'],[1870,125,63,'bandpass','side'],[7257,4000,99,'allpass','right']]],
 ['EQS',127,[[55,-575,43,'lowcut','left'],[1757,575,59,'lowshelf','mid'],[13909,3925,91,'hi_cut','left']]],
 ['MIX_EQ','mix',[[20,-4000,1,'lowcut','mid'],[3216,1050,39,'bandpass','left'],[15000,4000,99,'allpass','right']]],
 ['MODFX_EQ','modFx',[[137,-250,41,'lowshelf','side'],[1296,250,73,'bandpass','mid'],[13127,3925,97,'hi_cut','right']]],
 ['DELAY_EQ','delay',[[533,575,55,'bell','mid'],[837,-325,29,'lowshelf','left'],[8165,600,63,'hi_shelf','mid']]],
 ['REVERB_EQ','reverb',[[346,500,45,'bell','mid'],[1758,1000,60,'hi_shelf','side'],[9263,-500,55,'allpass','left']]],
];
for(const [name,key,expected] of cases)test(`${name} ${key} matches reviewed bands`,()=>{
 const input=bytes(name),file=parseM8(input),eqs=songView(file).eqs;
 const eq=typeof key==='number'?eqs.instrument[key]:eqs[key];
 assert.deepEqual(['lowBand','midBand','highBand'].map(k=>{const b=eq[k];return [b.frequency,b.gainHundredths,b.q,b.type.id,b.mode.id]}),expected);
 for(const k of ['lowBand','midBand','highBand']){const b=eq[k];assert.equal(b.gain,b.gainHundredths/100);assert.ok(Object.isFrozen(b.type));assert.ok(Object.isFrozen(b.mode));assert.equal(b.display.type,b.type.label);assert.equal(b.display.mode,b.mode.label);}
 assert.equal(eq.raw,typeof key==='number'?file.data.eqs.instrument[key]:file.data.eqs[key]);assert.deepEqual(Buffer.from(file.bytes),input);
});
test('EQ formatting preserves sign, zero padding and decimal Q',()=>{
 const e=songView(parseM8(bytes('MODFX_EQ'))).eqs.modFx;
 assert.deepEqual(e.lowBand.display,{frequency:'137',gain:'-02.50',q:'41',type:'LOWSHELF',mode:'SIDE'});
 assert.equal(e.midBand.display.gain,'02.50');assert.equal(e.highBand.display.gain,'39.25');
 const mix=songView(parseM8(bytes('MIX_EQ'))).eqs.mix;
 assert.equal(mix.lowBand.display.q,'01');assert.equal(mix.midBand.display.q,'39');assert.equal(mix.lowBand.display.gain,'-40.00');
});
for(const range of ['6.5.x','6.6.x'])test(`${range} all 128 banks and four global EQs retain their raw records`,()=>{
 const f=parseM8(bytes('DEFAULT',range)),v=songView(f).eqs;
 assert.equal(v.instrument.length,128);
 v.instrument.forEach((e,i)=>assert.equal(e.raw,f.data.eqs.instrument[i]));
 for(const k of ['mix','modFx','delay','reverb'])assert.equal(v[k].raw,f.data.eqs[k]);
 assert.equal(v.mix.lowBand.display.gain,'00.00');assert.equal(v.mix.lowBand.mode.id,'stereo');
});
test('unknown packed enums and signed gain remain lossless in a synthetic parsed record',()=>{
 const input=bytes('MIX_EQ');input[0x1b65e]=0xff;input.writeInt16LE(-1,0x1b661);
 const f=parseM8(input),v=songView(f).eqs.mix.lowBand;
 assert.equal(v.type.known,false);assert.equal(v.type.value,31);assert.equal(v.mode.known,false);assert.equal(v.mode.value,7);
 assert.equal(v.display.type,undefined);assert.equal(v.display.mode,undefined);assert.equal(v.raw.typeAndMode,255);
 assert.equal(v.gain,-0.01);assert.equal(v.display.gain,'-00.01');assert.deepEqual(Buffer.from(f.bytes),input);
 f.data.eqs.mix.lowBand.gain=125;assert.equal(v.gain,-0.01);assert.equal(v.display.gain,'-00.01');
 assert.equal(songView(f).eqs.mix.lowBand.display.gain,'01.25');
});
