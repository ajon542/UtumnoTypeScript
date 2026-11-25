import { DungeonLevel } from "../dungeon/DungeonLevel";
import { STAIR_DIRECTIONS, StairFacing } from "../dungeon/Tile";
import { getStairTransition } from "./StairInteractionSystem";

export const TOWN_STAIR_HALF_WIDTH = 1;

/**
 * Dungeon stairs replace one wall tile. Only the cardinal entrance tile
 * indicated by the facing permits interaction.
 * Town stairs can be used from their own tile or an adjacent walkable tile.
 */
export function stairAtEntrance(level: DungeonLevel, x: number, y: number, depth: number) {
    const standing = level.getTile(x, y);
    if (!standing?.isWalkable) return null;

    if (depth === 0) {
        const onStair = getStairTransition(standing.type, depth);
        if (onStair) return onStair;
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const nearby = level.getTile(x + dx, y + dy);
                const transition = getStairTransition(nearby?.type, depth);
                if (transition) return transition;
            }
        }
        return null;
    }

    for (const facing of Object.keys(STAIR_DIRECTIONS) as StairFacing[]) {
        const [dx, dy] = STAIR_DIRECTIONS[facing];
        const stair = level.getTile(x - dx, y - dy);
        if (stair?.stairFacing !== facing) continue;
        const transition = getStairTransition(stair.type, depth);
        if (transition) return transition;
    }
    return null;
}
