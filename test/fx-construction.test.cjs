'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {FX,PhraseRow,TableRow,M8ValidationError}=require('../dist/src');
test('FX construction accepts numeric bytes and resolver values, with independent copying',()=>{
 for(let command=0;command<256;command++){
  const fx=new FX({command,value:255-command}),copy=fx.clone();assert.equal(fx.command,command===255?null:command);assert.deepEqual(copy,fx);assert.notEqual(copy,fx);
 }
 const fx=new FX({command:FX.resolveCommand('chance').value,value:64});assert.equal(fx.commandDisplay(),'CHA');
});
test('FX and row constructor inputs enforce numeric command bytes',()=>{
 for(const command of [FX.resolveCommand(0),{value:0},'CHA',{},[]]){
  assert.throws(()=>new FX({command,value:0}),M8ValidationError);
  const fields={fx1:{command,value:0},fx2:{command:255,value:0},fx3:{command:255,value:0}};
  assert.throws(()=>new TableRow({transpose:0,volume:null,...fields}),M8ValidationError);
  assert.throws(()=>new PhraseRow({note:255,instrument:null,volume:null,...fields}),M8ValidationError);
 }
 assert.throws(()=>new FX({command:0,value:0,extra:1}),M8ValidationError);
});
