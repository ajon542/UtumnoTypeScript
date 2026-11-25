#!/usr/bin/env node
'use strict';
if (require.main === module) require('./console-status.cjs').installValidationConsole(__filename);

const assert = require('node:assert/strict');
const { createGame, isUnique, quiet, MONSTER_DEFINITIONS } = require('./headless_game.cjs');

// Reproducible ambient randomness for the ordinary (unseeded) game path.
function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function loadNormally(game, depth, randomSeed) {
    const previousRandom = Math.random;
    try {
        Math.random = createRandom(randomSeed);
        game.depth = depth;
        // The same level-loading method used by normal staircase travel.
        game.loadLevel(depth, 'up');
        assert.equal(game.level.depth, depth);
    } finally {
        Math.random = previousRandom;
    }
}

function findUnique(game) {
    for (let randomSeed = 0; randomSeed < 200; randomSeed++) {
        loadNormally(game, 10, randomSeed);
        const monster = game.monsters.find(monster => !monster.isDead && isUnique(monster));
        if (monster) {
            return { monster, randomSeed };
        }
    }
    throw new Error('No unique monster found during ordinary dungeon generation');
}

function runTest() {
    const { game, navigate, currentSeed } = createGame();
    const { monster, randomSeed } = findUnique(game);
    const definition = MONSTER_DEFINITIONS[monster.type];
    const originalId = definition.originalId;
    const originalSeed = currentSeed();
    const registry = () => game.monsterSpawner.uniqueRegistry;
    const livingCopies = () => game.monsters.filter(candidate =>
        MONSTER_DEFINITIONS[candidate.type].originalId === originalId && !candidate.isDead
    ).length;

    assert.notEqual(originalId, undefined, 'Unique must have an original ID');
    assert.equal(registry().isSlain(originalId), false, 'Unique was already slain');
    monster.takeDamage(monster.health);
    assert.equal(monster.isDead, true, 'Unique did not die');
    assert.equal(registry().isSlain(originalId), true, 'Death was not recorded');

    // Control: ordinary navigation must preserve the existing character's history.
    loadNormally(game, 10, randomSeed);
    assert.equal(registry().isSlain(originalId), true, 'Ordinary navigation lost slain history');
    assert.equal(livingCopies(), 0, 'Ordinary generation respawned a slain unique');
    assert.equal(registry().canSpawn(monster.type), false, 'Slain unique became eligible');

    // An explicit developer seed may replay a slain unique, but must not erase
    // the character's history when returning to ordinary gameplay.
    navigate(11, 12345);
    const historyAfterSeededNavigation = registry().isSlain(originalId);

    loadNormally(game, 10, randomSeed);
    return {
        unique: definition.name,
        originalSeed,
        returnSeed: currentSeed(),
        historyAfterSeededNavigation,
        historyAfterNormalNavigation: registry().isSlain(originalId),
        eligibleAfterNormalNavigation: registry().canSpawn(monster.type),
        livingCopiesAfterNormalNavigation: livingCopies()
    };
}

function main() {
    const result = quiet(runTest);
    console.log(JSON.stringify(result, null, 2));
    const passed = result.historyAfterSeededNavigation &&
        result.historyAfterNormalNavigation &&
        !result.eligibleAfterNormalNavigation &&
        result.livingCopiesAfterNormalNavigation === 0;
    console.log(passed
        ? 'PASS: Slain unique history preserved across seeded navigation'
        : 'FAIL: Seeded navigation did not preserve slain unique history');
    process.exitCode = passed ? 0 : 1;
}

main();
