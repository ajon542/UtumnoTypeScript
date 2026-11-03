import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Room } from "../dungeon/Room";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";
import { MONSTER_PLACEMENT_RULES } from "../data/MonsterPlacementConfig";

/** Coordinates only: the placement service has no entity, renderer or RNG ownership. */
export interface ContentPosition { readonly x: number; readonly y: number; }

/** Preserve monster spawning's attempt count, x/y draw order and rejection order. */
export function findMonsterSpawnPosition(
    level: DungeonLevel, room: Room, occupied: readonly ContentPosition[],
    playerX: number, playerY: number, random: () => number = Math.random
): ContentPosition | undefined {
    for (let attempt = 0; attempt < MONSTER_PLACEMENT_RULES.maxAttempts; attempt++) {
        const x = Math.floor(random() * room.width) + room.x;
        const y = Math.floor(random() * room.height) + room.y;
        const tile = level.getTile(x, y);
        if (!tile || tile.type !== TileType.Floor || !canWalkAt(level, x, y)) continue;
        if (x === playerX && y === playerY) continue;
        if (occupied.some(position => position.x === x && position.y === y)) continue;
        return { x, y };
    }
    return undefined;
}

/** Deterministic, row-major chest candidates. Never consume RNG while enumerating. */
export function listChestSpawnPositions(
    level: DungeonLevel, room: Room, player: ContentPosition,
    monsters: readonly ContentPosition[], chests: readonly ContentPosition[]
): ContentPosition[] {
    const positions: ContentPosition[] = [];
    for (let y = room.y; y < room.y + room.height; y++) {
        for (let x = room.x; x < room.x + room.width; x++) {
            if (level.getTile(x, y)?.type !== TileType.Floor || !canWalkAt(level, x, y)) continue;
            if (player.x === x && player.y === y) continue;
            if (monsters.some(monster => monster.x === x && monster.y === y)) continue;
            if (chests.some(chest => chest.x === x && chest.y === y)) continue;
            positions.push({ x, y });
        }
    }
    return positions;
}
