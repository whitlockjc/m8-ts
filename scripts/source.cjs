const path = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(process.env.M8_SCHEMA_ROOT || path.join(__dirname, '../../m8-lib'));
const baseRevision = '3a4cf8a6286ced020b1d8f1051989b52c10629ed';
const snapshot = require('./source-snapshot.json');
const revision = `${baseRevision}+snapshot.${snapshot.sha256}`;
function sourceDigest() {
  const paths = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--',
    'schemas', 'tools', 'defaults', 'object-format', 'conformance', ...['m8i', 'm8s', 'm8n', 'm8t'].map(ext => `:(glob)fixtures/**/*.${ext}`)], {encoding:'utf8'});
  const hash = createHash('sha256');
  for (const name of [...new Set(paths.split('\0').filter(Boolean))].sort()) {
    const bytes = fs.readFileSync(path.join(root, name));
    hash.update(name); hash.update('\0'); hash.update(String(bytes.length)); hash.update('\0'); hash.update(bytes);
  }
  return hash.digest('hex');
}
function verifySource() {
  const head = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
  if (head !== baseRevision) throw new Error(`Expected m8-lib base revision ${baseRevision}`);
  if (sourceDigest() !== snapshot.sha256) throw new Error('Schema source, tools, object format, defaults or binary fixtures differ from the reviewed source snapshot');
}
module.exports = { root, baseRevision, revision, verifySource, sourceDigest };
