'use strict';
// Test-only bridges for shared domain/storage assertions. Public rows never expose fx.
exports.fxs=row=>'fx' in row ? row.fx : [row.fx1,row.fx2,row.fx3];
exports.fxInputs=values=>Array.isArray(values)&&values.length===3?{fx1:values[0],fx2:values[1],fx3:values[2]}:{fx:values};
exports.fxSlot=index=>typeof index==='number'&&Number.isInteger(index)&&index>=0&&index<3?`fx${index+1}`:index;
exports.replaceFX=(row,index,fx)=>{
 const slot=exports.fxSlot(index);
 row[slot]=fx;return row[slot];
};
