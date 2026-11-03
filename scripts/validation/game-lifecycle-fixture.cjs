/* M2.32: Shared wiring for headless Game.prototype validators.
 * These validators intentionally bypass the browser constructor. Keep the
 * lifecycle dependency graph in one place, while leaving production code alone.
 */
function wireDungeonLifecycle(game, load) {
  if (!game || !game.levelGeneration || !game.monsterSpawner || !game.treasureChestSystem) {
    throw new Error('Game lifecycle fixture requires generation, monster spawner and chest system');
  }
  if (typeof load !== 'function') throw new TypeError('A TypeScript module loader is required');
  const { DungeonContentOrchestrator } = load('systems/DungeonContentOrchestrator.ts');
  const { DungeonLevelLifecycle } = load('systems/DungeonLevelLifecycle.ts');
  game.dungeonContent = new DungeonContentOrchestrator(game.monsterSpawner, game.treasureChestSystem);
  game.dungeonLifecycle = new DungeonLevelLifecycle(game.levelGeneration, game.dungeonContent);
  return game;
}
module.exports = { wireDungeonLifecycle };
