#!/usr/bin/env node
'use strict';
if (require.main === module) require('./console-status.cjs').installValidationConsole(__filename);

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
    root, src, createGame, isUnique, quiet, MONSTER_DEFINITIONS
} = require('./headless_game.cjs');

const { TileType } = src('dungeon/Tile');
const { game, navigate, currentSeed, groundItems } = createGame();
const normalRandom = Math.random;

function position(entity) {
    return { x: entity.x, y: entity.y };
}

function sortByPosition(entities) {
    return entities.sort((a, b) => a.y - b.y || a.x - b.x);
}

function positions(entities) {
    return sortByPosition(entities.map(position));
}

function itemSnapshot(item) {
    return {
        ...(item.fuel!==undefined?{fuel:item.fuel}:{}),
        name: item.name,
        type: item.type,
        originalKindId: item.originalKindId ?? null,
        effect: item.effect ?? null,
        equipmentSlot: item.equipmentSlot ?? null,
        damage: item.damage ? {
            count: item.damage.count,
            sides: item.damage.sides,
            bonus: item.damage.bonus ?? 0
        } : null,
        toHit: item.toHit,
        defense: item.defense,
        strength: item.strength,
        baseValue: item.baseValue ?? null
    };
}

function lootSnapshot(loot) {
    return {
        ...position(loot),
        gold: loot.gold,
        items: loot.items.map(itemSnapshot)
    };
}

function roomSnapshot(room) {
    return {
        x: room.x,
        y: room.y,
        width: room.width,
        height: room.height,
        centerX: room.centerX,
        centerY: room.centerY,
        type: room.type
    };
}

// Read the generated game state, using the public export field names.
function runtimeSnapshot() {
    const glyphs = {
        [TileType.Wall]: '#',
        [TileType.Floor]: '.',
        [TileType.StairsUp]: '<',
        [TileType.StairsDown]: '>'
    };
    const tiles = game.level.tiles.map(row => row.map(tile => glyphs[tile.type]).join(''));
    const stairs = { up: [], down: [] };
    for (let y = 0; y < tiles.length; y++) {
        for (let x = 0; x < tiles[y].length; x++) {
            if (tiles[y][x] === '<') stairs.up.push({ x, y });
            if (tiles[y][x] === '>') stairs.down.push({ x, y });
        }
    }
    return {
        seed: currentSeed(),
        depth: game.level.depth,
        mode: 'original',
        width: game.level.width,
        height: game.level.height,
        tiles,
        playerSpawn: position(game.player),
        stairs,
        rooms: sortByPosition(game.level.rooms.map(roomSnapshot)),
        monsters: sortByPosition(game.monsters.map(monster => {
            const definition = MONSTER_DEFINITIONS[monster.type];
            return {
                ...position(monster),
                type: monster.type,
                name: definition.name,
                originalId: definition.originalId ?? null,
                nativeDepth: definition.originalDepth ?? null,
                hp: monster.health,
                maxHp: monster.maxHealth,
                sleep: monster.originalSleep,
                isUnique: Boolean(isUnique(monster))
            };
        })),
        chests: positions(game.treasureChestSystem.listPositions()),
        groundItems: sortByPosition([...groundItems].map(entry => lootSnapshot({
            ...position(entry), ...entry.loot
        }))),
        traps: sortByPosition([...game.originalPressure.traps.values()].map(trap => ({
            ...position(trap), known: trap.known
        })))
    };
}

// Compare required fields; the schema permits additional export metadata.
function exportSnapshot(level) {
    return {
        seed: level.seed,
        depth: level.depth,
        mode: level.mode,
        width: level.width,
        height: level.height,
        tiles: level.tiles,
        playerSpawn: position(level.playerSpawn),
        stairs: { up: positions(level.stairs.up), down: positions(level.stairs.down) },
        rooms: sortByPosition(level.rooms.map(roomSnapshot)),
        monsters: sortByPosition(level.monsters.map(monster => ({
            ...position(monster),
            type: monster.type,
            name: monster.name,
            originalId: monster.originalId,
            nativeDepth: monster.nativeDepth,
            hp: monster.hp,
            maxHp: monster.maxHp,
            sleep: monster.sleep,
            isUnique: monster.isUnique
        }))),
        chests: positions(level.chests),
        groundItems: sortByPosition(level.groundItems.map(lootSnapshot)),
        traps: sortByPosition(level.traps.map(trap => ({
            ...position(trap), known: trap.known
        })))
    };
}

function assertSameLevel(actual, expected, label) {
    for (const field of Object.keys(actual)) {
        assert.deepEqual(actual[field], expected[field], `${label}: ${field} differs`);
    }
}

function exportLevels(output) {
    // Use the current Node executable directly: npm.cmd cannot be spawned
    // without a shell on Windows.
    const result = spawnSync(process.execPath, [
        path.join(root, 'scripts', 'simulate-levels.cjs'),
        '--seeds', '17,12345,4294967295',
        '--depths', '1,10,11',
        '--out', output
    ], { cwd: root, encoding: 'utf8', timeout: 180000 });

    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr || result.stdout || `Level export terminated by ${result.signal ?? "unknown cause"}`);
    const data = JSON.parse(fs.readFileSync(output, 'utf8'));
    assert(Array.isArray(data.levels), 'Export must contain a levels array');
    const expected = new Set([17, 12345, 4294967295].flatMap(seed =>
        [1, 10, 11].map(depth => `${seed}/${depth}`)
    ));
    for (const level of data.levels) {
        assert(expected.delete(`${level.seed}/${level.depth}`), 'Unexpected or duplicate level');
    }
    assert.equal(expected.size, 0, 'Export omitted requested levels');
    return data.levels;
}

function checkExportMatchesGame(levels) {
    for (const level of levels) {
        navigate(level.depth, level.seed);
        assertSameLevel(runtimeSnapshot(), exportSnapshot(level), `${level.seed}/${level.depth}`);
        assert.equal(Math.random, normalRandom);
    }
}

function checkRepeatedNavigation() {
    navigate(10, 12345);
    const first = runtimeSnapshot();

    navigate(11, 12345);
    assert.notDeepEqual(runtimeSnapshot().tiles, first.tiles);
    for (let i = 0; i < 200; i++) {
        Math.random();
    }
    navigate(10, 17);
    navigate(10, 12345);
    assertSameLevel(runtimeSnapshot(), first, 'repeated game level');
}

function checkRandomLevelReplay() {
    game.monsterSpawner.uniqueRegistry.reset();
    navigate(7, undefined);
    const seed = currentSeed();
    const first = runtimeSnapshot();
    assert(Number.isInteger(seed) && seed >= 0 && seed <= 4294967295);

    navigate(7, seed);
    assertSameLevel(runtimeSnapshot(), first, 'random level replay');

    navigate(7, undefined);
    assert.notEqual(currentSeed(), seed);
    assert.notDeepEqual(runtimeSnapshot().tiles, first.tiles);
}

function checkPlayerProgression() {
    const player = game.player;
    player.addGold(127);
    const state = [player.gold, player.health, player.experience, player.level, structuredClone(player.inventory)];
    navigate(10, 17);
    assert.equal(game.player, player);
    assert.deepEqual([
        player.gold, player.health, player.experience, player.level, structuredClone(player.inventory)
    ], state);
}

function checkUniqueRegistry() {
    let target;
    for (let seed = 0; seed < 200 && !target; seed++) {
        navigate(10, seed);
        target = game.monsters.find(isUnique);
    }
    assert(target, 'No unique found in sample');

    const registry = game.monsterSpawner.uniqueRegistry;
    assert.equal(registry.canSpawn(target.type), false, 'A live unique is eligible to spawn a second time');
    target.takeDamage(target.health);
    const id = MONSTER_DEFINITIONS[target.type].originalId;
    assert.equal(registry.isSlain(id), true, 'Unique death not recorded by runtime registry');
}

function main() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utumno-runtime-'));
    const results = [];

    function check(label, run) {
        try {
            quiet(run);
            results.push({ passed: true, label });
        } catch (error) {
            results.push({
                passed: false,
                label,
                message: error.message.split('\n').slice(0, 3).join('\n')
            });
        }
    }

    try {
        const levels = exportLevels(path.join(tmp, 'levels.json'));
        check('Developer navigation and runtime/export equivalence (9 levels)', () => checkExportMatchesGame(levels));
        check('Runtime reproducibility after intervening navigation and RNG use', checkRepeatedNavigation);
        check('Random levels record a seed and replay clean-state level', checkRandomLevelReplay);
        check('Player progression preserved across seeded navigation', checkPlayerProgression);
        check('Unique monster remains registered during seeded level gameplay', checkUniqueRegistry);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }

    for (const result of results) {
        console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.label}`);
        if (result.message) {
            console.log('  ' + result.message);
        }
    }
    process.exitCode = results.every(result => result.passed) ? 0 : 1;
}

main();
