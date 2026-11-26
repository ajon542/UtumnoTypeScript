'use strict';

// Shared test setup. Run the real generation systems without a browser.
// Observe game state through the existing game and rendering boundaries.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const root = path.resolve(process.argv[2] || path.resolve(__dirname, '../..'));
const projectRequire = Module.createRequire(path.join(root, 'package.json'));
let ts;
try {
    ts = projectRequire('typescript');
} catch {
    ts = require('typescript');
}

require.extensions['.ts'] = (mod, filename) => {
    const source = fs.readFileSync(filename, 'utf8');
    const compiled = ts.transpileModule(source, {
        fileName: filename,
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2020
        }
    });
    mod._compile(compiled.outputText, filename);
};

const noop = () => {};
class RenderStub {
    addChild() {}
    removeChild() {}
    destroy() {}
    updateVisibility() {}
    update() {}
}

// Replace rendering imports, not the dungeon or monster systems.
const originalLoad = Module._load;
Module._load = function (id, parent, ...rest) {
    if (id === 'pixi.js') {
        return new Proxy({}, {
            get: (_, name) => name === 'Assets' ? {} : RenderStub
        });
    }

    const name = id.split('/').pop().replace(/\.ts$/, '');
    if (['DungeonRenderer', 'EntityRenderer', 'Camera'].includes(name)) {
        return { [name]: RenderStub };
    }
    return originalLoad.call(this, id, parent, ...rest);
};

function src(file) {
    return require(path.join(root, 'src', file + '.ts'));
}

const { Game } = src('core/Game');
const { GameAdapter } = src('debug/GameAdapter');
const { MONSTER_DEFINITIONS } = src('data/MonsterConfig');
const { TownGenerator } = src('dungeon/TownGenerator');
const { GroundItemSystem } = src('systems/GroundItemSystem');
const { TreasureChestSystem } = src('systems/TreasureChestSystem');
const { MonsterSpawner } = src('systems/MonsterSpawner');
const { LevelGenerationSystem } = src('systems/LevelGenerationSystem');
const { createStartingPlayer } = src('systems/PlayerCreationSystem');

function displayNode() {
    return {
        children: [],
        position: { set: noop },
        addChild(...items) {
            this.children.push(...items);
            return items[0];
        },
        removeChildren() {
            this.children = [];
        },
        removeChild: noop
    };
}

const noRender = {
    add: noop,
    remove: noop,
    clear: noop,
    updateVisibility: noop,
    setLevel: noop
};

function createGame() {


    // Observe the actual floor loot passed to the existing renderer.
    const groundItems = new Set();
    const groundRenderer = {
        ...noRender,
        add(item) { groundItems.add(item); },
        remove(item) { groundItems.delete(item); },
        clear() { groundItems.clear(); }
    };

    // Bypass the browser-dependent constructor. Initialize real generation
    // systems and the minimum UI state needed by level transitions.
    const game = Object.assign(Object.create(Game.prototype), {
        world: displayNode(),
        rangedCombat: new (src('systems/OriginalRangedCombat').OriginalRangedCombat)(),
        rangedOverlay: { clear: noop },
        app: { screen: { width: 1024, height: 768 } },
        levelGeneration: new LevelGenerationSystem(new TownGenerator()),
        monsterSpawner: new MonsterSpawner(),
        groundItemSystem: new GroundItemSystem(groundRenderer),
        treasureChestSystem: new TreasureChestSystem(noRender),
        monsterRenderers: {
            clear: noop,
            initialize: noop,
            updateVisibility: noop
        },
        shopSystem: {
            close: noop,
            restockAll: noop,
            resetForNewCharacter: noop,
            advanceDungeonTime: noop,
            isOpen: false
        },
        input: { mouseDestination: null, clear: noop },
        hud: {
            hideGameOver: noop,
            setEquipmentComparisonPlayer: noop
        },
        updateHud: noop,
        updateStairPrompt: noop,
        entrancePrompt: displayNode(),
        entrancePromptBackground: displayNode(),
        entrancePromptKey: displayNode(),
        entrancePromptLabel: displayNode(),
        debugSystem: { isMapRevealed: false },
        trapMarkers: new Map(),
        depth: 1,
        deepestDepthReached: 1,
        returnPortalDepth: null,
        portalRenderer: null,
        currentLevelSeed: null,
        levelSeedHistory: [],
        player: createStartingPlayer(0, 0)
    });

    const adapter = new GameAdapter(game);

    assert.equal(typeof adapter.loadSeededLevel, 'function', 'Missing GameAdapter.loadSeededLevel');

    function currentSeed() {
        let seed;
        if (typeof adapter.getLevelSeed === 'function') {
            seed = adapter.getLevelSeed();
        } else if (typeof adapter.getSeed === 'function') {
            seed = adapter.getSeed();
        } else {
            seed = game.currentLevelSeed ?? game.levelSeed ?? game.level?.seed ?? null;
        }
        assert(seed === null || (Number.isInteger(seed) && seed >= 0 && seed <= 4294967295),
            'Invalid dungeon seed');
        return seed;
    }

    function navigate(depth, seed) {
        adapter.loadSeededLevel(depth, seed);
        assert.equal(adapter.getDepth(), depth);
        assert.notEqual(currentSeed(), null, 'Dungeon seed is missing');
        if (seed !== undefined) {
            assert.equal(currentSeed(), seed);
        }
    }

    return { game, navigate, currentSeed, groundItems };
}

function isUnique(monster) {
    return MONSTER_DEFINITIONS[monster.type].originalFlags?.includes('UNIQUE');
}

// Suppress game logging during tests, restoring it even on failure.
function quiet(run) {
    const log = console.log;
    const info = console.info;
    try {
        console.log = console.info = noop;
        return run();
    } finally {
        console.log = log;
        console.info = info;
    }
}

module.exports = { root, src, createGame, isUnique, quiet, MONSTER_DEFINITIONS };
