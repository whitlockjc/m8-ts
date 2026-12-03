'use strict';
const {fxs} = require('./named-fx-helpers.cjs');
const {songView}=require('../dist/src/song');
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {parseM8}=require('../dist/src');const {root}=require('../scripts/source.cjs');
const fixture=()=>parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/INST_MODS_FX.m8s')));
test('Phrase 00 and 01 reproduce all 30 captured modulation FX labels and arguments',()=>{
 const file=fixture(),v=songView(file);
 const cases=[{0:['EA1:ff','AT1:fe','HO1:fd'],1:['DE1:fc','ET1:fb'],3:['EA2:fa','AT2:f9','DE2:f8'],4:['SU2:f7','ET2:f6'],6:['EA3:f5','PK3:f4','BO3:f3'],7:['DE3:f2','ET3:f1'],9:['LA4:f0','LO4:ef','LS4:ee'],10:['LF4:ed','LT4:ec']},{0:['EA1:ff','AT1:fe','HO1:fd'],1:['DE1:fc','ET1:fb'],3:['TA2:fa','TS2:f9','TL2:f8'],4:['TH2:f7','TX2:f6']}];
 for(const [index,expected] of cases.entries()){
 const phrase=v.phrases[index];assert.equal(phrase.rows.length,16);
 for(const [rowIndex,row] of phrase.rows.entries()){
 assert.equal((row.note?.value ?? null),rowIndex===0?0x24:null);assert.equal(row.note?.label ?? null,rowIndex===0?'C-4':null);assert.equal(row.volume,rowIndex===0?0x64:null);assert.equal(row.instrument,rowIndex===0?index:null);
 for(const [slot,fx] of fxs(row).entries())assert.equal(`${fx.command.label}:${fx.value.toString(16)}`,expected[rowIndex]?.[slot]??'---:0');
 }
 }
});
test('Phrase context resets between phrases and remains unresolved before an explicit instrument',()=>{
 const file=fixture();file.data.phrases[1].steps[0].instrument=255;
 const v=songView(file);assert.equal(fxs(v.phrases[0].rows[0])[0].command.label,'EA1');assert.equal(fxs(v.phrases[1].rows[0])[0].command.known,false);
});
test('Explicit switches, invalid references, None and INS do not borrow unrelated context',()=>{
 const file=fixture(),rows=file.data.phrases[0].steps;
 rows[3].instrument=1;assert.equal(fxs(songView(file).phrases[0].rows[3])[0].command.label,'TA2');
 rows[3].instrument=128;assert.equal(songView(file).phrases[0].rows[3].instrument,128);assert.equal(fxs(songView(file).phrases[0].rows[3])[0].command.known,false);
 rows[3].instrument=2;assert.equal(songView(file).instruments[2].type,'none');assert.equal(fxs(songView(file).phrases[0].rows[3])[0].command.known,false);
 rows[3].instrument=0;fxs(rows[3])[2].command=0x43;
 const v=songView(file);assert.equal(fxs(v.phrases[0].rows[3])[2].command.label,'INS');assert.equal(fxs(v.phrases[0].rows[3])[0].command.known,false);assert.equal(fxs(v.phrases[0].rows[4])[0].command.known,false);
 rows[6].instrument=0;assert.equal(fxs(songView(file).phrases[0].rows[6])[0].command.label,'EA3');
});
for(const range of ['6.5.x','6.6.x'])test(`Phrase bytes and unset values survive ${range}`,()=>{
 const bytes=fs.readFileSync(path.join(root,`fixtures/${range}/songs/DEFAULT.m8s`)),file=parseM8(bytes);
 const raw=file.data.phrases[0].steps[0];raw.note=0;raw.volume=0;raw.instrument=0xfe;fxs(raw)[0].command=0x7f;fxs(raw)[0].value=0xab;
 const row=songView(file).phrases[0].rows[0];assert.equal((row.note?.value ?? null),0);assert.equal(row.volume,0);assert.equal(row.instrument,0xfe);assert.equal(fxs(row)[0].command.known,false);assert.equal(fxs(row)[0].value,0xab);
 raw.note=255;assert.equal((row.note?.value ?? null),0);assert.equal(songView(file).phrases[0].rows[0].note,null);assert.deepEqual(Buffer.from(file.bytes),bytes);
});

test('PHRASES Phrase 00 matches the complete 6.6.3C screen transcription',()=>{
 const bytes=fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/PHRASES.m8s'));
 const rows=songView(parseM8(bytes)).phrases[0].rows;
 const expected=[
 'C-1 7F 7E ARPFF ARCFE CHAFD', 'C#1 7D 7C DELFC GRVFB HOPFA',
 'D-1 7B 7A RNDF9 RNLF8 RETF7', 'D#1 79 78 REPF6 RTOF5 NTHF4',
 'E-1 77 76 PSLF3 PBNF2 PVBF1', 'F-1 75 74 PVXF0 SCAEF SCGEE',
 'F#1 73 72 SEDED SNGEC TBLEB', 'G-1 71 70 THOEA TICE9 TBXE8',
 'G#1 6F 6E TPOE7 TSPE6 GGRE5', 'A-1 6D 6C RMXE4 INSE3 NXTE2',
 'A#1 6B 6A ---00 ---00 ---00', 'B-1 69 68 ---00 ---00 ---00',
 'C-2 67 66 ---00 ---00 ---00', '--- -- -- ---00 ---00 ---00',
 '--- -- -- ---00 ---00 ---00', 'G-B 65 64 KILE1 OFFE0 MTTDF'];
 const hex=value=>value===null?'--':value.toString(16).toUpperCase().padStart(2,'0');
 assert.deepEqual(rows.map(row=>[row.note?.label ?? '---',hex(row.volume),hex(row.instrument),...fxs(row).map(fx=>fx.command.label+hex(typeof fx.value === 'number' ? fx.value : fx.value.value))].join(' ')),expected);
 assert.equal(fxs(rows[15])[1].command.value,0x1a);
 assert.equal((rows[15].note?.value ?? null),0x7f);
});

test('PHRASES Phrase FE matches the complete Mixer and Effects screen transcription',()=>{
 const file=parseM8(fs.readFileSync(path.join(root,'fixtures/6.5.x/songs/PHRASES.m8s')));
 const expected=[
 'C-1 7F 7E VMVFF VMXFE VDEFD', 'C#1 7D 7C VREFC VINFB USBFA',
 'D-1 7B 7A EQIF9 EQMF8 VT1F7', 'D#1 79 78 VT2F6 VT3F5 VT4F4',
 'E-1 77 76 VT5F3 VT6F2 VT7F1', 'F-1 75 74 VT8F0 XMTEF XMMEE',
 'F#1 73 72 XMFED XMWEC XMREB', 'G-1 71 70 XDTEA XDFE9 XDWE8',
 'G#1 6F 6E XDRE7 XRSE6 XRDE5', 'A-1 6D 6C XRME4 XRFE3 XRWE2',
 'A#1 6B 6A XRHE1 XRZE0 IMXDF', 'B-1 69 68 IDEDE IREDD VI2DC',
 'C-2 67 66 IM2DB ID2DA IR2D9', 'C#2 65 64 DJCD8 DJRD7 DJTD6',
 '--- -- -- ---00 ---00 ---00', 'D-2 63 62 OTTD5 OTCD4 OTID3'];
 const hex=value=>value===null?'--':value.toString(16).toUpperCase().padStart(2,'0');
 assert.deepEqual(songView(file).phrases[254].rows.map(row=>[row.note?.label ?? '---',hex(row.volume),hex(row.instrument),...fxs(row).map(fx=>fx.command.label+hex(typeof fx.value === 'number' ? fx.value : fx.value.value))].join(' ')),expected);
});
