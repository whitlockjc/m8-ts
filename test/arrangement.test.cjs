const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const read=(name,range='6.5.x')=>parseM8(fs.readFileSync(path.join(root,`fixtures/${range}/songs/${name}.m8s`)));
test('SONG_ROWS retains all tracks and first/last arrangement rows',()=>{
 const song=songView(read('SONG_ROWS'));assert.equal(song.rows.length,256);
 assert.deepEqual(song.rows[0].tracks,[1,2,3,4,5,6,7,8]);
 assert.deepEqual(song.rows[255].tracks,[247,248,249,250,251,252,253,254]);
 for(const row of song.rows.slice(1,255))assert.deepEqual(row.tracks,Array(8).fill(null));
});
test('CHAINS pairs Phrase references with their stored transpose at both boundaries',()=>{
 const file=read('CHAINS'),song=songView(file);assert.equal(song.chains.length,255);
 assert.deepEqual(song.rows[0].tracks,[0,254,null,null,null,null,null,null]);
 for(const [i,chain] of song.chains.entries()){
 assert.equal(chain.rows.length,16);assert.equal(chain.raw,file.data.chains[i]);
 for(const [j,row] of chain.rows.entries()){
 assert.equal(row.phrase,i===0?j:i===254?254-j:null);
 assert.equal(row.transpose,i===0?255-j:i===254?1+j:0);
 }
 }
 assert.equal(song.chains[song.rows[0].tracks[0]].rows[0].phrase,0);
 assert.equal(song.phrases[song.chains[254].rows[0].phrase].rows.length,16);
});
for(const range of ['6.5.x','6.6.x'])test(`Arrangement references preserve zero, FE, unset and snapshots ${range}`,()=>{
 const file=read('DEFAULT',range),original=Buffer.from(file.bytes);
 file.data.rows[0].tracks[0]=0;file.data.rows[255].tracks[7]=254;
 file.data.chains[0].rows[0].phrase=0;file.data.chains[254].rows[15].phrase=254;
 file.data.chains[0].rows[0].transpose=255;
 const song=songView(file);
 assert.equal(song.rows[0].tracks[0],0);assert.equal(song.rows[0].tracks[1],null);
 assert.equal(song.rows[255].tracks[7],254);assert.equal(song.chains[0].rows[0].phrase,0);
 assert.equal(song.chains[254].rows[15].phrase,254);assert.equal(song.chains[0].rows[0].transpose,255);
 assert.equal(song.chains[0].rows[1].phrase,null);
 file.data.rows[0].tracks[0]=255;file.data.chains[0].rows[0].phrase=255;file.data.chains[0].rows[0].transpose=0;
 assert.equal(song.rows[0].tracks[0],0);assert.equal(song.chains[0].rows[0].phrase,0);assert.equal(song.chains[0].rows[0].transpose,255);
 assert.deepEqual(Buffer.from(file.bytes),original);
});
