import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";

/** Only the single dungeon stair tile is solid. Town stairs remain walkable. */
export function isStairOpening(level: DungeonLevel, x: number, y: number): boolean {
    if (level.depth === 0) return false;
    const tile = level.getTile(x, y);
    return tile?.type === TileType.StairsUp || tile?.type === TileType.StairsDown;
}

export function canWalkAt(level: DungeonLevel, x: number, y: number): boolean {
    return Boolean(level.getTile(x, y)?.isWalkable) && !isStairOpening(level, x, y);
}
