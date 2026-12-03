const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
fs.mkdirSync(path.join(root, 'dist/generated'), { recursive: true });
fs.copyFileSync(path.join(root, 'generated/model.d.ts'), path.join(root, 'dist/generated/model.d.ts'));
