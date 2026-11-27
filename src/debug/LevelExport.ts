import { DungeonLevel } from "../dungeon/DungeonLevel";
import { RoomType } from "../dungeon/Room";
import { TileType } from "../dungeon/Tile";
import { TownGenerator } from "../dungeon/TownGenerator";
import { MONSTER_DEFINITIONS, MonsterType } from "../data/MonsterConfig";
import { Monster } from "../entities/Monster";
import { Item } from "../items/Item";
import { GroundItemSystem } from "../systems/GroundItemSystem";
import { LevelGenerationSystem } from "../systems/LevelGenerationSystem";
import { MonsterSpawner } from "../systems/MonsterSpawner";
import { createStartingPlayer } from "../systems/PlayerCreationSystem";
import { generateDungeonLevel, isValidLevelSeed } from "../systems/SeededLevelGeneration";
import { TreasureChestSystem } from "../systems/TreasureChestSystem";
import type { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import type { TreasureChestRendererManager } from "../rendering/TreasureChestRendererManager";

export type LevelExportMode = "original";

export interface ExportedPosition { x: number; y: number; }
export interface ExportedRoom extends ExportedPosition {
    width: number; height: number; centerX: number; centerY: number; type: RoomType;
}
export interface ExportedMonster extends ExportedPosition {
    type: number; name: string; originalId: number | null; nativeDepth: number | null;
    hp: number; maxHp: number; sleep: number; isUnique: boolean;
}
export interface ExportedItem {
    name: string; type: number; originalKindId: number | null; baseValue: number | null;
    damage: { count: number; sides: number; bonus: number } | null;
    defense: number; toHit: number; equipmentSlot: string | null; effect: number | null; strength: number; fuel?: number;
}
export interface ExportedGroundItem extends ExportedPosition { gold: number; items: ExportedItem[]; }
export interface ExportedTrap extends ExportedPosition { known: boolean; }
export interface LevelExport {
    seed: number;
    depth: number;
    mode: LevelExportMode;
    width: number;
    height: number;
    tiles: string[];
    rooms: ExportedRoom[];
    playerSpawn: ExportedPosition;
    stairs: { up: ExportedPosition[]; down: ExportedPosition[] };
    monsters: ExportedMonster[];
    chests: ExportedPosition[];
    groundItems: ExportedGroundItem[];
    traps: ExportedTrap[];
}
export interface LevelExportDocument { levels: LevelExport[]; }

const TILE_CHARACTERS: Record<TileType, string> = {
    [TileType.Wall]: "#",
    [TileType.Floor]: ".",
    [TileType.StairsUp]: "<",
    [TileType.StairsDown]: ">",
    [TileType.DoorClosed]: "+",
    [TileType.DoorOpen]: "'"
};

const noRenderer = { add(): void {}, remove(): void {}, clear(): void {}, updateVisibility(): void {}, setLevel(): void {} };

function exportTiles(level: DungeonLevel): string[] {
    return level.tiles.map(row => row.map(tile => TILE_CHARACTERS[tile.type]).join(""));
}

function exportStairs(level: DungeonLevel, type: TileType): ExportedPosition[] {
    return level.tiles.flat().filter(tile => tile.type === type).map(tile => ({ x: tile.x, y: tile.y }));
}

function exportMonster(monster: Monster): ExportedMonster {
    const definition = MONSTER_DEFINITIONS[monster.type];
    return {
        x: monster.x,
        y: monster.y,
        type: monster.type,
        name: definition.name ?? MonsterType[monster.type],
        originalId: definition.originalId ?? null,
        nativeDepth: definition.originalDepth ?? null,
        hp: monster.health,
        maxHp: monster.maxHealth,
        sleep: monster.originalSleep,
        isUnique: definition.originalFlags?.includes("UNIQUE") ?? false
    };
}

export function exportItem(item: Item): ExportedItem {
    return {
        name: item.name,
        type: item.type,
        originalKindId: item.originalKindId ?? null,
        baseValue: item.baseValue ?? null,
        damage: item.damage ? { count: item.damage.count, sides: item.damage.sides, bonus: item.damage.bonus ?? 0 } : null,
        defense: item.defense,
        toHit: item.toHit,
        equipmentSlot: item.equipmentSlot ?? null,
        effect: item.effect ?? null,
        ...(item.fuel!==undefined?{fuel:item.fuel}:{}),
        strength: item.strength
    };
}

export function generateLevelExport(depth: number, seed: number, mode: LevelExportMode = "original"): LevelExport {
    if (!Number.isSafeInteger(depth) || depth < 1) throw new Error(`Invalid depth: ${depth}`);
    if (!isValidLevelSeed(seed)) throw new Error(`Invalid seed: ${seed}`);
    if (mode !== "original") throw new Error(`Invalid mode: ${mode}`);
    const treasureChests = new TreasureChestSystem(noRenderer as unknown as TreasureChestRendererManager);
    const groundItems = new GroundItemSystem(noRenderer as unknown as GroundItemRendererManager);
    const generated = generateDungeonLevel({
        levelGeneration: new LevelGenerationSystem(new TownGenerator()),
        monsterSpawner: new MonsterSpawner(),
        treasureChests,
        groundItems
    }, { depth, seed, enteringFrom: "up", player: createStartingPlayer(0, 0), ignoreUniqueHistory: true });
    const { level, player, monsters, pressure } = generated;
    return {
        seed,
        depth,
        mode,
        width: level.width,
        height: level.height,
        tiles: exportTiles(level),
        rooms: level.rooms.map(room => ({
            x: room.x, y: room.y, width: room.width, height: room.height,
            centerX: room.centerX, centerY: room.centerY, type: room.type
        })),
        playerSpawn: { x: player.x, y: player.y },
        stairs: { up: exportStairs(level, TileType.StairsUp), down: exportStairs(level, TileType.StairsDown) },
        monsters: monsters.map(exportMonster),
        chests: treasureChests.listPositions(),
        groundItems: groundItems.listItems().map(item => ({
            x: item.x, y: item.y, gold: item.loot.gold, items: item.loot.items.map(exportItem)
        })),
        traps: pressure ? [...pressure.traps.values()].map(trap => ({ x: trap.x, y: trap.y, known: trap.known })) : []
    };
}

export function generateLevelExports(seeds: readonly number[], depths: readonly number[], mode: LevelExportMode = "original"): LevelExportDocument {
    const levels: LevelExport[] = [];
    for (const seed of seeds) {
        for (const depth of depths) levels.push(generateLevelExport(depth, seed, mode));
    }
    return { levels };
}
