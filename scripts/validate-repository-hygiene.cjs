#!/usr/bin/env node
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
// Enforce the repository layout for all future patch deliveries.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const allowed = new Set(['package.json', 'package-lock.json', 'tsconfig.json', 'webpack.config.js', 'jest.config.js', 'README.md', 'LICENSE.md', 'CONTRIBUTING.md', 'CHANGELOG.md']);
const violations = fs.readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => entry.name)
  .filter(name => (/\.(md|markdown|py|ps1|sh|cjs|mjs|js|ts)$/i.test(name) && !allowed.has(name)) || /^M\d+(?:\.\d+)*[-.]/i.test(name));
if (violations.length) {
  console.error('Repository hygiene FAILED: unexpected files in project root:');
  for (const name of violations) console.error(`  - ${name}`);
  console.error('Move milestone notes to docs/milestones/ and utilities to scripts/.');
  process.exitCode = 1;
} else {
  console.log('Repository hygiene PASS: root contains no stray milestone notes or utility scripts.');
}
