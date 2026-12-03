'use strict';
const {diagnosticLocation} = require('./validation-path-helper.cjs');
 const {test}=require('node:test');
const assert=require('node:assert/strict');
const {display,M8ValidationError,ScaleInterval,Scale,Color}=require('../dist/src');
test('generic helpers format without truncation, coercion or byte clamping',()=>{
 assert.equal(display.hex(0),'00');assert.equal(display.hex(15),'0F');
 assert.equal(display.hex(256),'100');assert.equal(display.hex(256,4),'0100');
 assert.equal(display.hex(255,1),'FF');assert.equal(display.hex(Number.MAX_SAFE_INTEGER),'1FFFFFFFFFFFFF');
 assert.equal(display.decimal(15),'15');assert.equal(display.decimal(7,3),'007');
 assert.equal(display.decimal(123,2),'123');assert.equal(display.decimal(0),'00');
 assert.equal(display.boolean(true),'ON');assert.equal(display.boolean(false),'OFF');
 assert.throws(()=>{display.hex=()=>''},TypeError);
});
test('helper errors identify invalid values and widths in JavaScript',()=>{
 for(const method of ['hex','decimal']){
  for(const value of [-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'15',true,null,undefined,1n,{},Symbol('bad')])
   assert.throws(()=>display[method](value),e=>e instanceof M8ValidationError&&diagnosticLocation(e)===`display.${method}.value`);
  for(const width of [0,-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'2',true,null,1n,Symbol('bad')])
   assert.throws(()=>display[method](1,width),e=>e instanceof M8ValidationError&&diagnosticLocation(e)===`display.${method}.width`);
 }
 for(const value of [0,1,'true',null,undefined,{},Symbol('bad')])assert.throws(()=>display.boolean(value),e=>e instanceof M8ValidationError&&diagnosticLocation(e)==='display.boolean.value');
});
test('domain formatting retains contextual meaning',()=>{
 const n=new ScaleInterval({enabled:false,offset:-0.25});
 assert.equal(n.enabledDisplay,'--');assert.equal(n.offsetDisplay,null);
 n.enable();assert.equal(n.offsetDisplay,'-00.25');
 assert.equal(new Scale().noteDisplay(2,4),'F#');
 const c=new Color({r:32,g:15,b:255});assert.deepEqual([c.r,c.g,c.b].map(x=>display.hex(x)),['20','0F','FF']);
 c.r=255;assert.equal(display.hex(c.r),'FF');assert.equal('hex' in c,false);
});
