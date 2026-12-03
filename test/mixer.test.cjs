const {songView}=require('../dist/src/song');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
test('MIXER view matches all main-page captured values',()=>{
 const f=read('MIXER'),bytes=Buffer.from(f.bytes),m=songView(f).mixer;
 assert.equal(m.volume,0x18);assert.deepEqual(m.trackVolumes,[1,2,3,4,5,6,7,8]);
 assert.deepEqual(m.sends,{modFx:9,delay:10,reverb:11});
 for(const [name,volume,values] of [['analog',12,[13,14,15]],['analogDualMono',16,[17,18,19]],['usb',20,[21,22,23]]]){
  const i=m.inputs[name];assert.equal(i.volume,volume);assert.deepEqual(Object.values(i.sends),values);
  assert.equal(i.display.volume,volume.toString(16).toUpperCase().padStart(2,'0'));assert.equal(i.display.sendsVisible,true);
  assert.deepEqual(Object.values(i.display.sends),values.map(v=>v.toString(16).toUpperCase().padStart(2,'0')));
 }
 assert.equal(m.limiter.amount,25);assert.equal(m.djFilter.cutoff,26);assert.equal(m.ott,27);
 assert.deepEqual(m.display,{volume:'18',trackVolumes:['01','02','03','04','05','06','07','08'],sends:{modFx:'09',delay:'0A',reverb:'0B'},limiter:'19',djFilter:'1A',ott:'1B'});
 assert.equal(m.raw,f.data.mixer);assert.equal('outputVolume' in m,false);assert.deepEqual(Buffer.from(f.bytes),bytes);
});
for(const range of ['6.5.x','6.6.x'])test(`DEFAULT ${range} preserves sends beneath the hidden input column`,()=>{
 const f=read('DEFAULT',range),m=songView(f).mixer,i=m.inputs.analogDualMono;
 assert.equal(m.volume,224);assert.deepEqual(m.trackVolumes,Array(8).fill(224));assert.deepEqual(m.sends,{modFx:224,delay:224,reverb:224});
 assert.equal(i.volume,255);assert.deepEqual(i.sends,{modFx:0,delay:0,reverb:0});assert.deepEqual(i.display,{volume:'--',sendsVisible:false,sends:null});
 assert.equal(m.inputs.analog.display.volume,'00');assert.equal(m.inputs.usb.display.volume,'00');assert.equal(m.display.djFilter,'80');
 assert.equal(m.limiter.amount,0);assert.equal(m.ott,0);assert.equal(m.softClip,false);
});
test('Mixer snapshots preserve hidden nonzero sends and unknown enum/toggle values',()=>{
 const f=read('DEFAULT'),bytes=Buffer.from(f.bytes);f.data.mixer.analogDualMonoInputSends.delay=0x5a;
 f.data.mixer.djFilterType=255;f.data.mixer.softClip=7;f.data.mixer.analogInputVolume=255;
 const before=songView(f).mixer;
 assert.equal(before.inputs.analogDualMono.sends.delay,90);assert.equal(before.inputs.analogDualMono.display.sends,null);
 assert.equal(before.inputs.analog.display.volume,'FF');assert.equal(before.djFilter.type.known,false);assert.equal(before.djFilter.type.value,255);
 assert.deepEqual(before.softClip,{kind:'unknown',value:7});
 f.data.mixer.analogDualMonoInputVolume=0;f.data.mixer.trackVolumes[0]=1;
 const after=songView(f).mixer;
 assert.equal(after.inputs.analogDualMono.display.sends.delay,'5A');assert.equal(before.inputs.analogDualMono.display.sends,null);
 assert.equal(before.trackVolumes[0],224);assert.equal(after.trackVolumes[0],1);assert.deepEqual(Buffer.from(f.bytes),bytes);
});
