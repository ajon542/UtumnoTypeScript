import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Room } from "../dungeon/Room";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";

/** Coordinates only: the placement service has no entity, renderer or RNG ownership. */
export interface ContentPosition { readonly x: number; readonly y: number; }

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
