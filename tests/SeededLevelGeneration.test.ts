jest.mock("pixi.js", () => ({
    Application: class {},
    Container: class {},
    Graphics: class {},
    Sprite: class {},
    Text: class {},
    Texture: class {},
    Assets: {},
    Rectangle: class {},
    AnimatedSprite: class {},
    Ticker: class {},
}));
jest.mock("../src/rendering/DungeonRenderer", () => ({ DungeonRenderer: class { zIndex = 0; destroy(): void {} } }));
jest.mock("../src/rendering/EntityRenderer", () => ({
    EntityRenderer: class { zIndex = 0; addChild(): void {} removeChild(): void {} destroy(): void {} }
}));
jest.mock("../src/rendering/PortalRenderer", () => ({ PortalRenderer: class { destroy(): void {} } }));
jest.mock("../src/rendering/Camera", () => ({ Camera: class { update(): void {} } }));

import { OriginalRangedCombat } from "../src/systems/OriginalRangedCombat";
import { Game } from "../src/core/Game";
import { GameAdapter } from "../src/debug/GameAdapter";
import { exportItem, generateLevelExport, generateLevelExports, LevelExport } from "../src/debug/LevelExport";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { Monster } from "../src/entities/Monster";
import { GroundItemSystem } from "../src/systems/GroundItemSystem";
import { DebugSystem } from "../src/systems/DebugSystem";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { createStartingPlayer } from "../src/systems/PlayerCreationSystem";
import {
    createLevelRandom, createOriginalPressure, generateDungeonLevel, LevelRandomSession, isValidLevelSeed, randomLevelSeed, withRandomSource
} from "../src/systems/SeededLevelGeneration";
import { TreasureChestSystem } from "../src/systems/TreasureChestSystem";

declare const require: (name: string) => any;
declare const __dirname: string;
declare const process: { execPath: string };
const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");
const os = require("os");
const root = path.resolve(__dirname, "..");

const noRenderer = () => ({
    add: jest.fn(), remove: jest.fn(), clear: jest.fn(), updateVisibility: jest.fn(), setLevel: jest.fn()
}) as never;

const contentOf = (level: LevelExport) => JSON.stringify(level);

let originalLog: typeof console.log;
beforeAll(() => { originalLog = console.log; console.log = () => undefined; });
afterAll(() => { console.log = originalLog; });

describe("seeded random primitives", () => {
    test("validates unsigned 32-bit seeds", () => {
        expect(isValidLevelSeed(0)).toBe(true);
        expect(isValidLevelSeed(4294967295)).toBe(true);
        expect(isValidLevelSeed(4294967296)).toBe(false);
        expect(isValidLevelSeed(-1)).toBe(false);
        expect(isValidLevelSeed(1.5)).toBe(false);
        expect(isValidLevelSeed("12" as never)).toBe(false);
    });

    test("random seeds are within range", () => {
        expect(randomLevelSeed(() => 0)).toBe(0);
        expect(randomLevelSeed(() => 0.999999999999)).toBe(4294967295);
        for (let i = 0; i < 50; i++) expect(isValidLevelSeed(randomLevelSeed())).toBe(true);
    });

    test("level random streams depend on both seed and depth", () => {
        const sample = (seed: number, depth: number) => { const r = createLevelRandom(seed, depth); return [r(), r(), r()]; };
        expect(sample(12345, 10)).toEqual(sample(12345, 10));
        expect(sample(12345, 10)).not.toEqual(sample(12345, 11));
        expect(sample(12345, 10)).not.toEqual(sample(12346, 10));
    });

    test("Math.random is restored even when generation throws", () => {
        const original = Math.random;
        expect(() => withRandomSource(() => 0.5, () => { throw new Error("boom"); })).toThrow("boom");
        expect(Math.random).toBe(original);
        expect(withRandomSource(() => 0.25, () => Math.random())).toBe(0.25);
        expect(Math.random).toBe(original);
    });
});

describe("seeded dungeon level generation", () => {
    test("the same seed and depth reproduce the exact same level content", () => {
        const first = generateLevelExport(10, 12345);
        const second = generateLevelExport(10, 12345);
        expect(contentOf(second)).toBe(contentOf(first));
        expect(first.monsters.length).toBeGreaterThan(0);
    });

    test("the same seed on a different depth produces a different level", () => {
        const ten = generateLevelExport(10, 12345);
        const eleven = generateLevelExport(11, 12345);
        expect(eleven.tiles).not.toEqual(ten.tiles);
        expect(eleven.depth).toBe(11);
    });

    test("different seeds produce different levels", () => {
        expect(generateLevelExport(10, 12345).tiles).not.toEqual(generateLevelExport(10, 99999).tiles);
    });

    test("monster rosters respect depth-dependent availability", () => {
        const deep = generateLevelExports([1, 2, 3, 4, 5], [30]).levels.flatMap(level => level.monsters);
        const shallow = generateLevelExports([1, 2, 3, 4, 5], [1]).levels.flatMap(level => level.monsters);
        const maxNative = (monsters: typeof deep) => Math.max(...monsters.map(m => m.nativeDepth ?? 0));
        expect(maxNative(deep)).toBeGreaterThan(maxNative(shallow));
    });

    test("export results do not depend on generation order", () => {
        const batch = generateLevelExports([12345, 99999], [1, 10, 11]).levels;
        const single = generateLevelExport(10, 99999);
        expect(contentOf(batch.find(level => level.seed === 99999 && level.depth === 10)!)).toBe(contentOf(single));
        expect(batch.map(level => [level.seed, level.depth])).toEqual([
            [12345, 1], [12345, 10], [12345, 11], [99999, 1], [99999, 10], [99999, 11]
        ]);
    });

    test("export does not leak the seeded random source", () => {
        const original = Math.random;
        const level = generateLevelExport(3, 7);
        expect(level.mode).toBe("original");
        expect(Math.random).toBe(original);
    });

    test("rejects invalid inputs", () => {
        expect(() => generateLevelExport(0, 1)).toThrow();
        expect(() => generateLevelExport(1, -1)).toThrow();
        expect(() => generateLevelExport(1, 4294967296)).toThrow();
        expect(() => generateLevelExport(1, 1, "other" as never)).toThrow();
    });

    test("game-like persistent systems and intervening random calls reproduce the export", () => {
        const spawner = new MonsterSpawner();
        const levelGeneration = new LevelGenerationSystem(new TownGenerator());
        const chests = new TreasureChestSystem(noRenderer());
        const ground = new GroundItemSystem(noRenderer());
        const player = createStartingPlayer(0, 0);
        player.debugSetLevel(20);
        generateDungeonLevel({ levelGeneration, monsterSpawner: spawner, treasureChests: chests, groundItems: ground },
            { depth: 5, seed: null, player });
        chests.clear(); ground.clear();
        const session = new LevelRandomSession(12345, 11);
        const { level } = session.run(() => levelGeneration.generate(11, "up", player));
        Math.random();
        const monsters = session.run(() => spawner.spawn(level, player.x, player.y, { ignoreUniqueHistory: true }));
        Math.random(); Math.random();
        const pressure = session.run(() => {
            chests.spawn(level, player, monsters);
            ground.populateFloor(level, player, monsters);
            return createOriginalPressure(level, { monsterSpawner: spawner, treasureChests: chests, groundItems: ground }, monsters, player);
        });
        const generated = { player, monsters, pressure };
        const exported = generateLevelExport(11, 12345);
        expect(generated.monsters.map(m => [m.x, m.y, m.type, m.health, m.originalSleep]))
            .toEqual(exported.monsters.map(m => [m.x, m.y, m.type, m.hp, m.sleep]));
        expect(chests.listPositions()).toEqual(exported.chests);
        expect(ground.listItems().map(item => ({ x: item.x, y: item.y, gold: item.loot.gold, items: item.loot.items.map(exportItem) })))
            .toEqual(exported.groundItems);
        expect([...generated.pressure!.traps.values()].map(t => ({ x: t.x, y: t.y, known: t.known }))).toEqual(exported.traps);
        expect({ x: generated.player.x, y: generated.player.y }).toEqual(exported.playerSpawn);
    });

    test("unseeded generation still uses the ambient random source", () => {
        const make = () => generateDungeonLevel({
            levelGeneration: new LevelGenerationSystem(new TownGenerator()),
            monsterSpawner: new MonsterSpawner(),
            treasureChests: new TreasureChestSystem(noRenderer()),
            groundItems: new GroundItemSystem(noRenderer())
        }, { depth: 4, seed: null, player: createStartingPlayer(0, 0) });
        const a = make(), b = make();
        expect(a.seed).toBeNull();
        expect(a.level.tiles.map(r => r.map(t => t.type).join("")))
            .not.toEqual(b.level.tiles.map(r => r.map(t => t.type).join("")));
    });
});

describe("unique history handling", () => {
    test("seeded reproduction ignores previously slain uniques while normal spawning honours them", () => {
        const uniqueType = (Object.keys(MONSTER_DEFINITIONS).map(Number) as MonsterType[])
            .find(type => MONSTER_DEFINITIONS[type].originalFlags?.includes("UNIQUE"))!;
        const spawner = new MonsterSpawner();
        const unique = new Monster(1, 1, uniqueType, 5);
        spawner.uniqueRegistry.track(unique);
        unique.takeDamage(unique.health);
        spawner.uniqueRegistry.beginLevel();
        expect(spawner.uniqueRegistry.canSpawn(uniqueType)).toBe(false);
        expect(spawner.uniqueRegistry.canSpawn(uniqueType, true)).toBe(true);
    });
});

describe("game integration", () => {
    const makeGame = () => {
        const game = Object.create(Game.prototype) as any;
        Object.assign(game, {
            depth: 1, deepestDepthReached: 1, levelSeed: null, returnPortalDepth: null,
            rangedCombat: new OriginalRangedCombat(), rangedOverlay: { clear: jest.fn() },
            trapMarkers: new Map(), playerHealthBarTimeMs: 0, trapAlertRemainingMs: 0,
            shopSystem: { restockAll: jest.fn(), replenishHealthPotions: jest.fn(), close: jest.fn() },
            input: { mouseDestination: null },
            hud: { hideGameOver: jest.fn(), setEquipmentComparisonPlayer: jest.fn() },
            groundItemSystem: new GroundItemSystem(noRenderer()),
            treasureChestSystem: new TreasureChestSystem(noRenderer()),
            monsterRenderers: { clear: jest.fn(), initialize: jest.fn() },
            world: { removeChildren: jest.fn(), addChild: jest.fn(), sortableChildren: false },
            levelGeneration: new LevelGenerationSystem(new TownGenerator()),
            monsterSpawner: new MonsterSpawner(),
            debugSystem: new DebugSystem(),
            entrancePrompt: { removeChildren: jest.fn(), addChild: jest.fn(), position: { set: jest.fn() } },
            app: { screen: { width: 800, height: 600 } },
            updateHud: jest.fn(),
            updateStairPrompt: jest.fn()
        });
        return game;
    };
    const snapshot = (game: any) => ({
        tiles: game.level.tiles.map((row: any[]) => row.map(tile => tile.type).join("")),
        monsters: game.monsters.map((m: Monster) => [m.x, m.y, m.type, m.health, m.originalSleep]),
        chests: game.treasureChestSystem.listPositions(),
        ground: game.groundItemSystem.listItems().map((item: any) => [item.x, item.y, item.loot.gold, item.loot.items.map(exportItem)]),
        traps: [...game.originalPressure.traps.values()].map((t: any) => [t.x, t.y])
    });

    test("normal play generates a random, visible seed that reproduces the level through the adapter", () => {
        const game = makeGame();
        const adapter = new GameAdapter(game);
        game.loadLevel(1);
        game.debugChangeDepth(1);
        const seed = adapter.getLevelSeed();
        expect(seed).not.toBeNull();
        expect(isValidLevelSeed(seed)).toBe(true);
        const original = snapshot(game);
        adapter.loadSeededLevel(5, 1);
        adapter.loadSeededLevel(2, seed!);
        expect(adapter.getDepth()).toBe(2);
        expect(adapter.getLevelSeed()).toBe(seed);
        expect(snapshot(game)).toEqual(original);
    });

    test("seeded levels in the game match the automated export", () => {
        const game = makeGame();
        const adapter = new GameAdapter(game);
        game.loadLevel(1);
        adapter.loadSeededLevel(10, 12345);
        const exported = generateLevelExport(10, 12345);
        const state = snapshot(game);
        expect(state.monsters).toEqual(exported.monsters.map(m => [m.x, m.y, m.type, m.hp, m.sleep]));
        expect(state.chests).toEqual(exported.chests);
        expect(state.traps).toEqual(exported.traps.map(t => [t.x, t.y]));
        expect(adapter.getLevelSeed()).toBe(12345);
        adapter.loadSeededLevel(11, 12345);
        expect(snapshot(game).tiles).not.toEqual(state.tiles);
        adapter.loadSeededLevel(10, 12345);
        expect(snapshot(game)).toEqual(state);
    });

    test("loading without a seed picks a fresh random seed and town has no seed", () => {
        const game = makeGame();
        const adapter = new GameAdapter(game);
        game.loadLevel(1);
        const first = adapter.getLevelSeed();
        adapter.loadSeededLevel(3);
        expect(adapter.getDepth()).toBe(3);
        expect(isValidLevelSeed(adapter.getLevelSeed())).toBe(true);
        expect(adapter.getLevelSeed()).not.toBe(first);
        game.depth = 0;
        game.loadLevel(0);
        expect(adapter.getLevelSeed()).toBeNull();
    });

    test("invalid adapter requests are rejected without changing depth", () => {
        const game = makeGame();
        const adapter = new GameAdapter(game);
        game.loadLevel(1);
        expect(() => adapter.loadSeededLevel(0, 1)).toThrow();
        expect(() => adapter.loadSeededLevel(2, -5)).toThrow();
        expect(adapter.getDepth()).toBe(1);
    });
});

describe("simulate:levels command", () => {
    const script = path.join(root, "scripts", "simulate-levels.cjs");
    const run = (...args: string[]) => childProcess.spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

    test("exports schema-valid, reproducible JSON", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "utumno-levels-"));
        const out = path.join(dir, "levels.json");
        const result = run("--seeds", "12345,99999", "--depths", "1,10,11", "--out", out);
        expect(result.status).toBe(0);
        const document = JSON.parse(fs.readFileSync(out, "utf8"));
        expect(document.levels).toHaveLength(6);
        const Ajv2020 = require("ajv/dist/2020").default;
        const validate = new Ajv2020({ allErrors: true }).compile(JSON.parse(fs.readFileSync(path.join(root, "schemas", "level-export.schema.json"), "utf8")));
        const valid = validate(document);
        expect(valid ? true : validate.errors).toBe(true);
        expect(JSON.stringify(document.levels[1])).toBe(JSON.stringify(generateLevelExport(10, 12345)));
        fs.rmSync(dir, { recursive: true, force: true });
    }, 60000);

    test("rejects invalid arguments with a non-zero exit code", () => {
        expect(run("--seeds", "abc", "--depths", "1").status).toBe(1);
        expect(run("--seeds", "1", "--depths", "0").status).toBe(1);
        expect(run("--depths", "1").status).toBe(1);
        expect(run("--seeds", "4294967296", "--depths", "1").status).toBe(1);
    }, 60000);
});
