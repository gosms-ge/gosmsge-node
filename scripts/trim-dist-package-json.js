// lib/user-agent.ts imports the SDK version from package.json, so tsc copies
// the whole package.json to dist/package.json. A full copy there is wrong
// ("main": "dist/index.js" points to dist/dist/index.js, which Node warns about
// when the dist folder is required directly), so keep only what the compiled
// code reads (version) plus the module type.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'dist', 'package.json');
const { version } = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.writeFileSync(file, `${JSON.stringify({ version, type: 'commonjs' }, null, 2)}\n`);
