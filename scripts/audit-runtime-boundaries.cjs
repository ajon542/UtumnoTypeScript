#!/usr/bin/env node
'use strict';
/* Architecture guardrails, deliberately read-only. This does not certify parity. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const game = read('src/core/Game.ts');
const bot = read('scripts/simulate-dungeon.cjs');
const checks = [];
const check = (name, pass, detail) => checks.push({name, status: pass ? 'PASS' : 'FAIL', detail});
const shared = [
  'MonsterSystem', 'PlayerCombatSystem', 'MovementSystem',
  'GroundItemSystem', 'TreasureChestSystem', 'MonsterSpawner'
];
for (const name of shared) {
  const browser = new RegExp(`from\\s+["'][^"']*/${name}["']`).test(game);
  const simulator = new RegExp(`load\\(["']systems/${name}\\.ts["']\\)`).test(bot);
  check(`shared-${name}`, browser && simulator, {browser, simulator});
}
const sourceFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs);
    else if (entry.name.endsWith('.ts')) sourceFiles.push(abs);
  }
}
walk(path.join(root, 'src'));
const nonDebugImports = [];
for (const abs of sourceFiles) {
  const rel = path.relative(path.join(root, 'src'), abs).replace(/\\/g, '/');
  if (rel.startsWith('debug/')) continue;
  const content = fs.readFileSync(abs, 'utf8');
  for (const match of content.matchAll(/\b(?:from\s*|import\s*\(|require\s*\()\s*["']([^"']+)["']/g)) {
    const target = match[1];
    if ((target.includes('/debug/') || target === '../debug' || target === './debug') &&
        !(rel === 'index.ts' && target === './debug/attachDeveloperToolkit')) {
      nonDebugImports.push({source:rel, target});
    }
  }
}
check('debug-one-way-dependency', nonDebugImports.length === 0, nonDebugImports);
const fixture = read('scripts/validation/game-lifecycle-fixture.cjs');
const consumers = ['validate-runtime-lifecycle.cjs', 'validate-runtime-transitions.cjs'];
const fixtureConsumers = consumers.map(name => ({
  name, shared: /wireDungeonLifecycle\(g,\s*load\)/.test(read('scripts/' + name))
}));
check('shared-validation-fixture', fixture.includes('function wireDungeonLifecycle') &&
  fixtureConsumers.every(x => x.shared), fixtureConsumers);
const knownGaps = [
  'The simulator owns bot decision-making and frame scheduling.',
  'The simulator does not execute the entire browser Game.loadLevel lifecycle.',
  'Shared production systems do not prove identical inputs, rendering integration, or complete browser/headless parity.',
  'New ability and status-effect APIs are future gameplay infrastructure, not completed by this audit.'
];
const result = {
  milestone:'M2.32',
  kind:'static-architecture-guardrails',
  checks,
  passed:checks.filter(x=>x.status==='PASS').length,
  failed:checks.filter(x=>x.status==='FAIL').length,
  knownGaps,
  conclusion:'Passing means these architectural guardrails hold; it is not runtime parity certification.'
};
const outArg = process.argv.indexOf('--out');
if (outArg !== -1 && process.argv[outArg+1]) {
  const dest = path.resolve(process.argv[outArg+1]);
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  fs.writeFileSync(dest, JSON.stringify(result,null,2)+'\n');
}
console.log(JSON.stringify(result,null,2));
if (result.failed) process.exitCode = 1;
