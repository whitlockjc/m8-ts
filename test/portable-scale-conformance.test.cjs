'use strict';
// Thin adapter: expected values and operations live in m8-lib, not in this runner.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const YAML=require('yaml');
const api=require('../dist/src');
const {root,verifySource}=require('../scripts/source.cjs');
verifySource();
const suite=require(path.join(root,'tools/verify-conformance')).verifyConformance();
function bytes(ref) {
 const result=Buffer.from(fs.readFileSync(path.join(root,suite.fixtures[ref.fixture].path)));
 for(const patch of ref.patches||[])result.set(patch.bytes,patch.offset);
 return result;
}
function readPath(value,parts) { return parts.reduce((v,key)=>v[key],value); }
function outcome(run,expected) {
 if(!expected)return run();
 assert.throws(run,error=>{
  assert.ok(error instanceof (expected.category==='validation'?api.M8ValidationError:api.M8ReadError));
  if(expected.path)assert.deepEqual(error.path,expected.path);
  return true;
 });
}
function input(spec) {
 switch(spec.kind) {
  case 'construct':return new api.Scale(structuredClone(spec.options),spec.context);
  case 'binary':return api.readScale(bytes(spec.bytes));
  case 'text':return api.readScale(Object.hasOwn(spec,'text')?spec.text:spec.format==='json'?JSON.stringify(spec.document):YAML.stringify(spec.document),{format:spec.format});
  default:throw Error(`Unsupported input ${spec.kind}`);
 }
}
for(const c of suite.cases)test(`portable Scale: ${c.id}`,()=>{
 let current=outcome(()=>input(c.input),c.expectError),original;
 for(const step of c.steps) {
  const target=step.target==='original'?original:current;
  outcome(()=>{
   switch(step.op) {
    case 'set':readPath(target,step.path.slice(0,-1))[step.path.at(-1)]=step.value;break;
    case 'enable':target.intervals[step.index].enable();break;
    case 'disable':target.intervals[step.index].disable();break;
    case 'clone':original=target;current=target.clone();assert.notEqual(current,original);break;
    case 'roundTrip': {
     const next=api.readScale(api.writeScale(target,{format:step.format}),{format:step.format});
     if(step.target==='original')original=next;else current=next;
     break;
    }
    case 'assert':assert.deepEqual(readPath(target,step.path),step.value);break;
    case 'binaryEquals':assert.deepEqual(Buffer.from(api.writeScale(target)),bytes(step.bytes));break;
    default:throw Error(`Unsupported operation ${step.op}`);
   }
  },step.expectError);
 }
});
