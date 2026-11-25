#!/usr/bin/env node
'use strict';
if (require.main === module) require('./console-status.cjs').installValidationConsole(__filename);

const assert = require('node:assert/strict');
const { src, createGame, isUnique, quiet, MONSTER_DEFINITIONS } = require('./headless_game.cjs');
const { rollMonsterType } = src('data/MonsterSpawnSelection');
const { game, navigate } = createGame();

function findUnique() {
    game.monsterSpawner.uniqueRegistry.reset();
    for (let seed = 0; seed < 200; seed++) {
        navigate(10, seed);
        const target = game.monsters.find(monster => !monster.isDead && isUnique(monster));
        if (target) {
            return { target, seed };
        }
    }
    throw new Error('No unique monster found');
}

// A repeatable sequence of random draws for the reinforcement test.
function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function findReinforcementRoll(targetType) {
    const registry = game.monsterSpawner.uniqueRegistry;
    for (let seed = 1; seed <= 200000; seed++) {
        const random = createRandom(seed);
        random(); // The reinforcement spawner chooses a position first.

        // Find a roll that would select the target if it were eligible.
        const type = rollMonsterType(game.level.depth, random, type =>
            type === targetType || registry.canSpawn(type)
        );
        if (type === targetType) {
            return seed;
        }
    }
    throw new Error('Could not find a random roll for the target');
}

function attempt(killFirst) {
    const { target, seed } = findUnique();
    if (killFirst) {
        target.takeDamage(target.health);
    }

    const roll = findReinforcementRoll(target.type);
    // The real spawner uses its own eligibility rules and registry.
    const added = game.monsterSpawner.spawnReinforcement(
        game.level,
        game.player.x,
        game.player.y,
        game.monsters,
        createRandom(roll)
    );
    assert(added.length > 0, 'No reinforcement generated');
    game.monsters.push(...added);

    return {
        seed,
        depth: game.level.depth,
        unique: MONSTER_DEFINITIONS[target.type].name,
        originalPosition: { x: target.x, y: target.y },
        originalAlive: !target.isDead,
        reinforcements: added.map(monster => ({
            name: MONSTER_DEFINITIONS[monster.type].name,
            x: monster.x,
            y: monster.y
        })),
        livingCopies: game.monsters.filter(monster =>
            monster.type === target.type && !monster.isDead
        ).length,
        targetRespawned: added.some(monster => monster.type === target.type)
    };
}

function main() {
    const results = quiet(() => [attempt(false), attempt(true)]);
    const labels = ['TEST 1: Living unique', 'TEST 2: Slain unique'];
    for (const [index, result] of results.entries()) {
        console.log(labels[index]);
        console.log(JSON.stringify(result, null, 2));
        console.log(result.targetRespawned
            ? 'FAIL: The same unique was spawned again'
            : 'PASS: The unique was not spawned again');
    }
    process.exitCode = results.some(result => result.targetRespawned) ? 1 : 0;
}

main();
