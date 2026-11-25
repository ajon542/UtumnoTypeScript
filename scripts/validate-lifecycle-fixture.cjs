/* M2.32: Smoke test of the shared fixture used by four runtime validators. */
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { wireDungeonLifecycle } = require('./validation/game-lifecycle-fixture.cjs');
const calls = [];
class Content {
  constructor(monsters, chests) { calls.push('content'); this.monsters = monsters; this.chests = chests; }
}
class Lifecycle {
  constructor(generation, content) { calls.push('lifecycle'); this.generation = generation; this.content = content; }
}
const modules = {
  'systems/DungeonContentOrchestrator.ts': { DungeonContentOrchestrator: Content },
  'systems/DungeonLevelLifecycle.ts': { DungeonLevelLifecycle: Lifecycle },
};
const game = { levelGeneration: {}, monsterSpawner: {}, treasureChestSystem: {} };
assert.equal(wireDungeonLifecycle(game, name => modules[name]), game);
assert.deepEqual(calls, ['content', 'lifecycle']);
assert.equal(game.dungeonContent.monsters, game.monsterSpawner);
assert.equal(game.dungeonContent.chests, game.treasureChestSystem);
assert.equal(game.dungeonLifecycle.generation, game.levelGeneration);
assert.equal(game.dungeonLifecycle.content, game.dungeonContent);
assert.throws(() => wireDungeonLifecycle({}, name => modules[name]), /requires/);
assert.throws(() => wireDungeonLifecycle(game, null), /loader/);
for (const name of ['validate-runtime-lifecycle.cjs', 'validate-runtime-transitions.cjs']) {
  const source = fs.readFileSync(path.join(__dirname, name), 'utf8');
  assert.match(source, /wireDungeonLifecycle\(g,load\)/);
  assert.doesNotMatch(source, /new DungeonLevelLifecycle\(/);
}
console.log('M2.32 lifecycle fixture: PASS');
