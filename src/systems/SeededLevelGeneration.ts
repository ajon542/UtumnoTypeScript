import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { GroundItemSystem } from "./GroundItemSystem";
import { LevelGenerationSystem } from "./LevelGenerationSystem";
import { MonsterSpawner } from "./MonsterSpawner";
import { OriginalDungeonPressure } from "./OriginalDungeonPressure";
import { TreasureChestSystem } from "./TreasureChestSystem";

export const MAX_LEVEL_SEED = 0xFFFFFFFF;

export function isValidLevelSeed(seed: unknown): seed is number {
    return typeof seed === "number" && Number.isSafeInteger(seed) && seed >= 0 && seed <= MAX_LEVEL_SEED;
}

export function randomLevelSeed(random: () => number = Math.random): number {
    return Math.min(MAX_LEVEL_SEED, Math.floor(random() * 0x100000000)) >>> 0;
}

export function createSeededRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function levelRandomState(seed: number, depth: number): number {
    let hash = (seed ^ Math.imul(depth, 0x9E3779B1)) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 16), 0x85EBCA6B);
    hash = Math.imul(hash ^ (hash >>> 13), 0xC2B2AE35);
    return (hash ^ (hash >>> 16)) >>> 0;
}

export function createLevelRandom(seed: number, depth: number): () => number {
    return createSeededRandom(levelRandomState(seed, depth));
}

export function withRandomSource<T>(random: () => number, action: () => T): T {
    const previous = Math.random;
    Math.random = random;
    try {
        return action();
    } finally {
        Math.random = previous;
    }
}

export class LevelRandomSession {
    public readonly seed: number | null;
    private readonly random: (() => number) | null;

    constructor(seed: number | null, depth: number) {
        if (seed !== null && !isValidLevelSeed(seed)) throw new Error(`Invalid level seed: ${seed}`);
        this.seed = depth > 0 ? seed : null;
        this.random = this.seed === null ? null : createLevelRandom(this.seed, depth);
    }

    public run<T>(action: () => T): T {
        return this.random ? withRandomSource(this.random, action) : action();
    }
}

export function createOriginalPressure(
    level: DungeonLevel,
    systems: Pick<DungeonLevelSystems, "monsterSpawner" | "treasureChests" | "groundItems">,
    monsters: Monster[],
    player: Player
): OriginalDungeonPressure | null {
    if (level.depth <= 0) return null;
    const occupied = (): {x: number; y: number}[] => [
        ...systems.treasureChests.listPositions(), ...systems.groundItems.listPositions()
    ];
    const pressure = new OriginalDungeonPressure(level, systems.monsterSpawner, monsters, player, () => Math.random(), occupied);
    pressure.generateTraps(occupied());
    return pressure;
}

export interface DungeonLevelSystems {
    readonly levelGeneration: Pick<LevelGenerationSystem, "generate">;
    readonly monsterSpawner: MonsterSpawner;
    readonly treasureChests: Pick<TreasureChestSystem, "spawn" | "listPositions">;
    readonly groundItems: Pick<GroundItemSystem, "populateFloor" | "listPositions">;
}

export interface DungeonLevelRequest {
    readonly depth: number;
    readonly seed: number | null;
    readonly enteringFrom?: "up" | "down";
    readonly player: Player;
    readonly ignoreUniqueHistory?: boolean;
}

export interface GeneratedDungeonLevel {
    readonly seed: number | null;
    readonly depth: number;
    readonly level: DungeonLevel;
    readonly player: Player;
    readonly monsters: Monster[];
    readonly pressure: OriginalDungeonPressure | null;
}

export function generateDungeonLevel(systems: DungeonLevelSystems, request: DungeonLevelRequest): GeneratedDungeonLevel {
    const { depth } = request;
    const session = new LevelRandomSession(request.seed, depth);
    const { level, player } = session.run(() =>
        systems.levelGeneration.generate(depth, request.enteringFrom ?? "up", request.player));
    const monsters = depth === 0 ? [] : session.run(() => systems.monsterSpawner.spawn(
        level, player.x, player.y, { ignoreUniqueHistory: request.ignoreUniqueHistory }));
    const pressure = session.run(() => {
        systems.treasureChests.spawn(level, player, monsters);
        systems.groundItems.populateFloor(level, player, monsters);
        return createOriginalPressure(level, systems, monsters, player);
    });
    return { seed: session.seed, depth, level, player, monsters, pressure };
}
