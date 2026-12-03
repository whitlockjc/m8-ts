const {diagnosticLocation} = require('./validation-path-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {findSchemaVersion,M8ValidationError}=require('../dist/src');
const registry=require('../generated/registry.json');
for(const route of registry) test(`schema lookup ${route.firmware} ${route.kind}`,()=>{
 for(const selector of [route.firmware,route.firmware.replace('x','0'),route.firmware.replace('x','2'),route.firmware.replace('x','999')])
  assert.equal(findSchemaVersion(selector,route.kind),route.version);
});
test('schema lookup uses file schema versions, not firmware versions',()=>{
 assert.equal(findSchemaVersion('6.5.2','instrument'),'6.0.1');
 assert.equal(findSchemaVersion('6.6.3','instrument'),'6.0.2');
 assert.equal(findSchemaVersion('6.6.x','song'),'6.6.2');
 assert.equal(findSchemaVersion('6.6.x','scale'),'4.0.1');
 assert.equal(findSchemaVersion('6.6.x','theme'),'1.0.2');
});
test('malformed and unsupported selectors fail with actionable validation details',()=>{
 for(const value of [undefined,null,6.6,{},[],true,'','6','6.6','6.x','latest','6.6.*','6.6.X','6.6.3C','v6.6.3','06.6.3','6.06.3','6.6.03',' 6.6.3','6.6.x ','6.6.3\n','6.6.-1','6.6.3.0','6.7.x','5.2.3','7.0.0'])
  assert.throws(()=>findSchemaVersion(value,'instrument'),e=>e instanceof M8ValidationError&&e.code==='INVALID_VALUE'&&diagnosticLocation(e)==='findSchemaVersion.m8Version'&&e.expected.length>0);
});
test('file kinds are validated in JavaScript too',()=>{
 for(const kind of [undefined,null,0,{},[],true,'','Sampler','sampler','Instrument','instruments','song '])
  assert.throws(()=>findSchemaVersion('6.6.x',kind),e=>e instanceof M8ValidationError&&diagnosticLocation(e)==='findSchemaVersion.kind');
});
