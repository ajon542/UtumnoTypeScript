import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";

/** The 3x3 visible stair opening; only dungeon floors use this collision rule.
 * The E interaction is performed from the approach tiles, not the opening.
 */
export function isStairOpening(level: DungeonLevel, x: number, y: number): boolean {
    if (level.depth === 0) return false;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const tile = level.getTile(x + dx, y + dy);
            if (tile?.type === TileType.StairsUp || tile?.type === TileType.StairsDown) {
                return true;
            }
        }
    }
    return false;
}

export function canWalkAt(level: DungeonLevel, x: number, y: number): boolean {
    return Boolean(level.getTile(x, y)?.isWalkable) && !isStairOpening(level, x, y) && !level.solidProps.has(`${x},${y}`);
}
