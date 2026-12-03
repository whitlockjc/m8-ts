const fs = require('node:fs');
const path = require('node:path');
const { readInstrument } = require('../dist/src');
const { root } = require('../scripts/source.cjs');
for (const suffix of ['A', 'B']) {
  const file = readInstrument(fs.readFileSync(path.join(root, `fixtures/6.6.x/instruments/HYP_EMB_${suffix}.m8i`)));
  const { metadata, table, ...view } = file;
  console.log(`${view.name}: ${view.parameters.shape?.label} (${view.parameters.shape?.value})`);
  console.dir({ type: view.type, parameters: view.parameters, filter: view.filter, amplifier: view.amplifier, mixer: view.mixer, modulators: view.modulators }, { depth: null });
}
