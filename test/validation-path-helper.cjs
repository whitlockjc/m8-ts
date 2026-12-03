// Existing regression assertions describe readable locations; public paths remain arrays.
exports.diagnosticLocation = error => error.context + error.path.map(p => typeof p === 'number' ? `[${p}]` : `.${p}`).join('');
