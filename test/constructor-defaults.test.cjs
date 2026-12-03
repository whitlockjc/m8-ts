'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {root}=require('../scripts/source.cjs');
const {Theme,Color,Scale,ScaleInterval,readTheme,readScale,writeTheme,writeScale,M8ValidationError}=require('../dist/src');
const defaults=require('../generated/defaults.json');
const roles=Object.keys(defaults['theme/1.0.2/default'].data);
const rgb=color=>({r:color.r,g:color.g,b:color.b});
for(const firmware of ['6.5.x','6.6.x'])test(`${firmware} default Theme and Scale constructors recreate fixture bytes`,()=>{
 const themeBytes=fs.readFileSync(`${root}/fixtures/${firmware}/themes/DEFAULT.m8t`);
 const scaleBytes=fs.readFileSync(`${root}/fixtures/${firmware}/scales/${firmware==='6.5.x'?'CHROMATIC_DEFAULT':'CHROMATIC'}.m8n`);
 const theme=new Theme(undefined,{firmwareVersion:firmware}),scale=new Scale(undefined,{firmwareVersion:firmware});
 assert.deepEqual(writeTheme(theme),new Uint8Array(themeBytes));
 assert.deepEqual(writeScale(scale),new Uint8Array(scaleBytes));
 assert.equal(theme.metadata.source,undefined);assert.equal(scale.metadata.source,undefined);
 for(const role of roles)assert.deepEqual(rgb(theme[role]),defaults['theme/1.0.2/default'].data[role]);
 assert.equal(scale.name,'CHROMATIC');assert.equal(scale.tune,440);
 for(const interval of scale.intervals)assert.deepEqual({enabled:interval.enabled,offset:interval.offset},{enabled:true,offset:0});
});
test('Theme defaults complete roles and individual channels without replacing falsy values',()=>{
 const theme=new Theme({background:undefined,textTitles:{r:0,g:undefined},cursor:{},meterPeak:{g:1}});
 assert.deepEqual(rgb(theme.textTitles),{r:0,g:32,b:64});
 assert.deepEqual(rgb(theme.cursor),{r:0,g:255,b:255});
 assert.deepEqual(rgb(theme.meterPeak),{r:255,g:1,b:128});
 assert.deepEqual(rgb(new Theme().textTitles),{r:255,g:32,b:64});
 const color=new Color({r:7,g:8,b:9}),copy=new Theme({background:color});
 color.r=99;assert.equal(copy.background.r,7);assert.notEqual(copy.background,color);
 theme.cursor.g=22;assert.equal(new Theme().cursor.g,255);assert.equal(theme.selection.g,255);
 assert.equal(readTheme(writeTheme(theme)).cursor.g,22);
});
test('default completion never masks invalid inputs, unknown keys or caller exceptions',()=>{
 for(const value of [null,false,0,'',[],{bad:1}])assert.throws(()=>new Theme(value),M8ValidationError);
 for(const role of roles){
  for(const input of [null,false,0,'',[],{hex:'000000'},{r:null},{g:-1},{b:256},{r:0.1}])
   assert.throws(()=>new Theme({[role]:input}),M8ValidationError);
  assert.throws(()=>new Theme({[role]:{r:null}}),e=>e instanceof M8ValidationError&&JSON.stringify(e.path)===JSON.stringify([role,'r']));
 }
 const cause=new Error('caller getter');
 assert.throws(()=>new Theme({background:{get r(){throw cause;}}}),e=>e===cause);
 assert.throws(()=>new Color({}),M8ValidationError);
 assert.throws(()=>new Color({r:1}),M8ValidationError);
 assert.throws(()=>new Theme({}, {schemaVersion:'9.9.9'}),M8ValidationError);
});
test('Scale preserves false, zero and empty-name overrides and owns independent intervals',()=>{
 const scale=new Scale({name:'',tune:undefined,intervals:Array.from({length:12},()=>({enabled:false,offset:0}))});
 assert.equal(scale.name,'');assert.equal(scale.tune,440);assert.equal(scale.intervals[0].enabled,false);
 scale.intervals[0].enable();scale.intervals[0].offset=1;
 assert.equal(scale.intervals[1].enabled,false);assert.equal(scale.intervals[1].offset,0);
 assert.equal(new Scale().intervals[0].offset,0);
 assert.equal(new ScaleInterval().enabled,true);
 assert.throws(()=>new Scale({intervals:Array(12)}),M8ValidationError);
 assert.throws(()=>new Scale({tune:null}),M8ValidationError);
});
test('loaded copies and clones retain Scale and Theme bytes',()=>{
 const scale=new Scale(),bytes=writeScale(scale);
 const loaded=readScale(bytes),clone=loaded.clone();
 assert.deepEqual(writeScale(clone),bytes);assert.notEqual(clone.intervals[0],loaded.intervals[0]);
 const source=readTheme(fs.readFileSync(`${root}/fixtures/6.6.x/themes/THEME_HSV_C.m8t`));
 for(const copy of [new Theme(source),source.clone()]){
  assert.deepEqual(writeTheme(copy),writeTheme(source));
  for(const role of roles)assert.notEqual(copy[role],source[role]);
 }
});
