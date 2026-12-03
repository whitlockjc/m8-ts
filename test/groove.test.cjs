const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8,Ppq}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
test('GROOVES preserves first and last records including zero and high values',()=>{
 const file=read('GROOVES'),song=songView(file);assert.equal(song.grooves.length,32);
 assert.deepEqual(song.grooves[0].steps,[0,8,16,24,32,40,48,56,64,72,80,88,96,104,112,120]);
 assert.deepEqual(song.grooves[31].steps,[254,253,252,251,250,249,248,247,246,245,244,243,242,241,240,239]);
 for(const [i,groove] of song.grooves.entries()){
 assert.equal(groove.steps.length,16);assert.equal(groove.raw,file.data.grooves[i]);
 if(i>0&&i<31)assert.deepEqual(groove.steps,[6,6,...Array(14).fill(null)]);
 }
});
for(const range of ['6.5.x','6.6.x'])test(`Groove defaults, unset and snapshots ${range}`,()=>{
 const file=read('DEFAULT',range),bytes=Buffer.from(file.bytes),song=songView(file);
 for(const groove of song.grooves)assert.deepEqual(groove.steps,[6,6,...Array(14).fill(null)]);
 file.data.grooves[0].steps[0]=0;file.data.grooves[0].steps[1]=255;file.data.grooves[31].steps[15]=254;
 const changed=songView(file);assert.equal(changed.grooves[0].steps[0],0);assert.equal(changed.grooves[0].steps[1],null);
 assert.equal(changed.grooves[31].steps[15],254);assert.equal(song.grooves[0].steps[0],6);assert.equal(song.grooves[31].steps[15],null);
 assert.deepEqual(Buffer.from(file.bytes),bytes);
});

for (const range of ['6.5.x','6.6.x']) test(`PPQ defaults and unknown selectors ${range}`,()=>{
 const file=read('DEFAULT',range),before=Buffer.from(file.bytes),view=songView(file);
 assert.equal(view.grooves[0].ppq,Ppq.PPQ24);
 file.data.groovePpqs[0]=255;
 assert.equal(songView(file).grooves[0].ppq,undefined);
 assert.equal(songView(file).raw.groovePpqs[0],255);
 assert.equal(view.grooves[0].ppq,24);
 assert.deepEqual(Buffer.from(file.bytes),before);
});
test('PPQ captures match A-F and the older GROOVES fixture',()=>{
 for(const [index,name] of [...'ABCDEF'].entries()){
  const song=songView(read(`PPQ_${name}`,'6.6.x'));
  const expected=Array(32).fill(0);expected[0]=Math.min(index,3);
  if(index>=4)expected[1]=1;if(index>=5)expected[31]=1;
  assert.deepEqual(song.grooves.map(g=>g.ppq),expected.map(code=>[24,48,96,192][code]));
  for(const [i,g] of song.grooves.entries()){
   assert.equal(g.ppq,[Ppq.PPQ24,Ppq.PPQ48,Ppq.PPQ96,Ppq.PPQ192][expected[i]]);
  }
 }
 const old=songView(read('GROOVES'));
 assert.equal(old.grooves[0].ppq,192);
 assert.equal(old.grooves[1].ppq,24);assert.equal(old.grooves[31].ppq,24);
});

for (const range of ['6.5.x','6.6.x']) test(`All unsupported PPQ bytes stay unknown ${range}`,()=>{
 const file=read('DEFAULT',range);
 for(let code=4;code<=255;code++){
  file.data.groovePpqs[0]=code;
  const view=songView(file);
  assert.equal(view.grooves[0].ppq,undefined);
  assert.equal(view.raw.groovePpqs[0],code);
 }
});


test('Swing percentages match the three original GROOVES captures',()=>{
 const song=songView(read('GROOVES'));
 assert.deepEqual(song.grooves[0].swing,[null,40,44.4,46.1,47,47.6,48,48.2]);
 assert.deepEqual(song.grooves[31].swing,[50,50,50.1,50.1,50.1,50.1,50.1,50.1]);
 assert.deepEqual(song.grooves[1].swing,[50,...Array(7).fill(null)]);
});
for(const name of ['SWING_ZERO_A','SWING_ZERO_B','SWING_UNSET'])test(`Swing blank display matches ${name}`,()=>{
 assert.deepEqual(songView(read(name,'6.6.x')).grooves[0].swing,Array(8).fill(null));
});
test('Swing displays 66.6 after an unset row, without rounding to 66.7',()=>{
 assert.deepEqual(songView(read('SWING_AFTER','6.6.x')).grooves[0].swing,
  [null,66.6,...Array(6).fill(null)]);
});
for(const range of ['6.5.x','6.6.x'])test(`Swing snapshots preserve raw data and handle inferred unset-first case ${range}`,()=>{
 const file=read('DEFAULT',range),bytes=Buffer.from(file.bytes),view=songView(file);
 const rawSteps=[...file.data.grooves[0].steps];
 assert.deepEqual(view.grooves[0].swing,[50,...Array(7).fill(null)]);
 assert.deepEqual(file.data.grooves[0].steps,rawSteps);
 // Synthetic contract check, not additional device evidence for --/positive.
 file.data.grooves[0].steps[0]=255;
 assert.equal(songView(file).grooves[0].swing[0],null);
 assert.equal(view.grooves[0].swing[0],50);
 assert.deepEqual(Buffer.from(file.bytes),bytes);
});
test('Swing ratio remains equal across the four captured PPQ resolutions',()=>{
 for(const name of 'ABCD')assert.deepEqual(songView(read(`PPQ_${name}`,'6.6.x')).grooves[0].swing,[50,...Array(7).fill(null)]);
});


test('SWING_96 unequal pair matches captured 21.7% at 96 PPQ',()=>{
 const file=read('SWING_96','6.6.x'),bytes=Buffer.from(file.bytes);
 const groove=songView(file).grooves[0];
 assert.deepEqual(groove.steps,[5,18,...Array(14).fill(null)]);
 assert.equal(groove.ppq,Ppq.PPQ96);
 assert.deepEqual(groove.swing,[21.7,...Array(7).fill(null)]);
 assert.deepEqual(Buffer.from(file.bytes),bytes);
});
