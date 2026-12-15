'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const YAML=require('yaml');
const root=path.resolve(__dirname,'..');
test('public package identity and license are consistent',()=>{
 const pkg=require('../package.json'),lock=require('../package-lock.json');
 assert.equal(pkg.name,'m8-ts');assert.equal(lock.name,pkg.name);assert.equal(lock.packages[''].name,pkg.name);
 assert.notEqual(pkg.private,true);assert.equal(pkg.license,'Apache-2.0');
 assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);
 assert.deepEqual(lock.packages[''].engines,pkg.engines);
 assert.match(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),/Apache License/);
 assert.equal(require('../scripts/source.cjs').baseRevision.length,40);
});
test('CI uses pinned actions and the canonical source revision',()=>{
 const workflow=YAML.parse(fs.readFileSync(path.join(root,'.github/workflows/verify.yml'),'utf8'));
 assert.deepEqual(workflow.permissions,{contents:'read'});
 const steps=workflow.jobs.verify.steps;
 for(const step of steps.filter(s=>s.uses))assert.match(step.uses,/^[\w/-]+@[0-9a-f]{40}$/);
 for(const step of steps.filter(s=>s.uses?.startsWith('actions/checkout@')))assert.equal(step.with['persist-credentials'],false);
 const schema=steps.find(s=>s.with?.repository==='whitlockjc/m8-lib');
 assert.equal(schema.with.ref,'${{ steps.schema.outputs.revision }}');
 assert.ok(steps.find(s=>s.id==='schema').run.includes('.baseRevision'));
 assert.ok(steps.some(s=>s['working-directory']==='m8-lib'&&s.run.includes('npm run verify')));
 assert.ok(steps.some(s=>s.name==='Install and verify library'&&s.run.includes('npm run verify')));
 assert.ok(!steps.some(s=>s.run?.includes('npm publish')));
});
